/**
 * Stackra file contract:
 * Purpose: `SubscriptionService`, the subscription lifecycle: start (a trial, or a first payment on a hosted page
 *          that saves the method), activate when that payment succeeds, renew each period with a merchant-initiated
 *          charge, dun a failed renewal on the retry days and cancel when the last retry fails, change the plan at the
 *          next renewal, cancel now or at the period's end, pause and resume, pay a past-due period, and swap the
 *          saved method.
 * Boundary: isomorphic, over the `Subscriptions`, `SubscriptionPlans` and `SubscriptionPayments` ports; the
 *           dashboard settings arrive as `SubscriptionRules`. Money moves only through `SubscriptionPayments` (the
 *           payments package), and every charge has a reference stable per period and attempt, so a lost answer is
 *           looked up, never charged twice. A plan change never prorates: the new price bills from the next renewal,
 *           and it is refused while a first or past-due payment is owed, so a hosted page always activates the price
 *           it charged.
 *           A pause stops renewals and moves the period's end by the paused time on resume. A trial is given once per
 *           customer (`Subscriptions#hasTrialed`, which counts ended subscriptions too, and `trialEndsAt` is kept for
 *           good once set), so cancelling and starting again never yields a second free period. A hosted payment that
 *           succeeds after its subscription was canceled (the customer paid an open page after dunning or a cancel)
 *           activates it again, because the customer was charged.
 *           A sweep (`renewDue`) isolates each renewal: one that throws is logged with its subscription id, counted
 *           (`subscriptions.renewal.failed`, labelled by error code only) and reported, left as it was so the next
 *           sweep tries it again under the same reference, and the sweep goes on; one summary line is logged per
 *           sweep. A declined renewal keeps the provider's decline code on the subscription (`declineCode`). The
 *           logger, metrics and error reporter are read, one call at a time, from the optional `Container`, each only
 *           when the host binds it (an unbound one is skipped, so a host without them still boots and renews).
 * Runtime: isomorphic
 * Governing contract: STA-3541 (recurring plans, renewals, dunning, the customer portal's actions).
 */
import { Service } from "@stackra/container";
import type { AnyClass, Container } from "@stackra/container";
import { Logger, Metrics } from "@stackra/contracts";
import { isRefusal } from "@stackra/errors";
import { ErrorReporter } from "@stackra/errors/contracts";
import type { SavedMethod } from "@stackra/payments/contracts";

import { RenewalOutcome } from "#contracts/enums/renewal-outcome.enum";
import { SubscriptionStatus } from "#contracts/enums/subscription-status.enum";
import type { SubscriptionPayments } from "#contracts/ports/subscription-payments.port";
import type { SubscriptionPlans } from "#contracts/ports/subscription-plans.port";
import type { Subscriptions } from "#contracts/ports/subscriptions.port";
import type { HostedPayment } from "#contracts/types/hosted-payment.type";
import type { SubscriptionPrice } from "#contracts/types/subscription-price.type";
import type { Subscription } from "#contracts/types/subscription.type";
import { SubscriptionNotFoundError } from "#core/errors/subscription-not-found.error";
import { SubscriptionPriceNotFoundError } from "#core/errors/subscription-price-not-found.error";
import { SubscriptionStateError } from "#core/errors/subscription-state.error";
import { addInterval } from "#core/functions/add-interval.function";
import type { StartSubscription } from "#core/types/start-subscription.type";
import type { StartedSubscription } from "#core/types/started-subscription.type";
import type { SubscriptionRules } from "#core/types/subscription-rules.type";

/** A day in milliseconds. */
const DAY_MS = 86_400_000;

/** How long a pending renewal waits before the sweep asks again. */
const PENDING_RECHECK_MS = 3_600_000;

/** The counter a renewal that threw adds one to. */
const RENEWAL_FAILED_METRIC = "subscriptions.renewal.failed";

/** The `error` label of a renewal that threw something other than a refusal: no free text in a label. */
const UNEXPECTED = "unexpected";

/** The states that renew at the period's end. */
const RENEWING: ReadonlySet<SubscriptionStatus> = new Set([
  SubscriptionStatus.Trialing,
  SubscriptionStatus.Active,
]);

/**
 * The states whose plan may change. An incomplete or past-due subscription may have a hosted page open for its current
 * price (`start`, `payDue`), and `paymentSucceeded` activates on `pendingPriceId ?? priceId` without knowing which
 * price that page charged, so changing the plan there would let a page paid at one price buy a period of another.
 */
const PLAN_CHANGEABLE: ReadonlySet<SubscriptionStatus> = new Set([
  SubscriptionStatus.Trialing,
  SubscriptionStatus.Active,
  SubscriptionStatus.Paused,
]);

/**
 * Runs the lifecycle.
 *
 * @example
 * const { subscription, payment } = await subscriptions.start({ customerId, market: "sa", priceId, returnUrl, cancelUrl }, now);
 * await subscriptions.renewDue(rules, now);
 */
export class SubscriptionService extends Service {
  /** Where subscriptions are kept. */
  private readonly subscriptions: Subscriptions;

  /** The prices and packs. */
  private readonly plans: SubscriptionPlans;

  /** Takes the money. */
  private readonly payments: SubscriptionPayments;

  /**
   * Where the optional `Logger`, `Metrics` and `ErrorReporter` of a renewal sweep are read from, when bound. Read at
   * call time, never injected as ports: an injected port nobody binds would fail the host's boot.
   */
  private readonly container: Container | undefined;

  /**
   * @param subscriptions - where subscriptions are kept.
   * @param plans - the catalogue.
   * @param payments - takes the money.
   * @param container - the container a sweep's `Logger`, `Metrics` and `ErrorReporter` are read from, each only when
   *   bound (STA-3961); without it a sweep renews the same and records nothing.
   */
  constructor(
    subscriptions: Subscriptions,
    plans: SubscriptionPlans,
    payments: SubscriptionPayments,
    container?: Container,
  ) {
    super();
    this.subscriptions = subscriptions;
    this.plans = plans;
    this.payments = payments;
    this.container = container;
  }

  /**
   * Starts a subscription: trialing when the price has trial days and the customer never had a trial, otherwise
   * incomplete with its first payment's hosted page (which saves the method for renewals).
   *
   * @throws SubscriptionPriceNotFoundError when the price is not in the catalogue.
   */
  async start(request: StartSubscription, now: Date): Promise<StartedSubscription> {
    const price = await this.requirePrice(request.priceId);
    const id = `sub_${crypto.randomUUID().replaceAll("-", "")}`;
    // One trial per customer: a customer who trialed before (even on an ended subscription) pays from the start.
    const trial = price.trialDays > 0 && !(await this.subscriptions.hasTrialed(request.customerId));
    const subscription: Subscription = {
      id,
      customerId: request.customerId,
      market: request.market,
      priceId: price.id,
      status: trial ? SubscriptionStatus.Trialing : SubscriptionStatus.Incomplete,
      currentPeriodStart: now,
      currentPeriodEnd: trial
        ? new Date(now.getTime() + price.trialDays * DAY_MS)
        : addInterval(now, price.interval, price.intervalCount),
      ...(trial ? { trialEndsAt: new Date(now.getTime() + price.trialDays * DAY_MS) } : {}),
      cancelAtPeriodEnd: false,
      failedAttempts: 0,
      createdAt: now,
    };
    await this.subscriptions.save(subscription);
    if (trial) return { subscription };
    const payment = await this.hostedPayment(subscription, price, request, `${id}:first`);
    return { subscription, payment };
  }

  /**
   * Opens a hosted page for a past-due period, so the customer pays it (with a new card) instead of waiting for the
   * next retry. The reference is stable per period and attempt, so asking twice opens one payment.
   *
   * @throws SubscriptionNotFoundError; SubscriptionStateError when nothing is owed.
   */
  async payDue(
    subscriptionId: string,
    pages: Pick<StartSubscription, "returnUrl" | "cancelUrl" | "locale">,
  ): Promise<HostedPayment> {
    const subscription = await this.require(subscriptionId);
    if (
      subscription.status !== SubscriptionStatus.PastDue &&
      subscription.status !== SubscriptionStatus.Incomplete
    )
      throw SubscriptionStateError.create({ status: subscription.status });
    const price = await this.requirePrice(subscription.pendingPriceId ?? subscription.priceId);
    return this.hostedPayment(
      subscription,
      price,
      pages,
      `${subscription.id}:due:${subscription.currentPeriodEnd.getTime()}:${subscription.failedAttempts}`,
    );
  }

  /**
   * Records that a hosted payment succeeded (the host calls it when the payments package confirms the reference): an
   * incomplete, past-due or canceled subscription becomes active for a fresh period from `now`, with the saved method.
   * A canceled one is included because its customer was charged: a page opened before the last dunning retry or a
   * cancellation can still be paid, and money taken must never leave the subscription ended. An active, trialing or
   * paused subscription is returned unchanged.
   *
   * @throws SubscriptionNotFoundError.
   */
  async paymentSucceeded(
    subscriptionId: string,
    method: SavedMethod | undefined,
    now: Date,
  ): Promise<Subscription> {
    const subscription = await this.require(subscriptionId);
    if (
      subscription.status !== SubscriptionStatus.Incomplete &&
      subscription.status !== SubscriptionStatus.PastDue &&
      subscription.status !== SubscriptionStatus.Canceled
    )
      return subscription;
    const price = await this.requirePrice(subscription.pendingPriceId ?? subscription.priceId);
    const {
      nextRetryAt: _retry,
      pastDueSince: _since,
      pendingPriceId: _pending,
      canceledAt: _canceled,
      declineCode: _decline,
      ...rest
    } = subscription;
    const active: Subscription = {
      ...rest,
      priceId: price.id,
      status: SubscriptionStatus.Active,
      cancelAtPeriodEnd: false,
      currentPeriodStart: now,
      currentPeriodEnd: addInterval(now, price.interval, price.intervalCount),
      failedAttempts: 0,
      ...(method === undefined ? {} : { method }),
    };
    await this.subscriptions.save(active);
    return active;
  }

  /**
   * Renews every subscription due at `now` (at most `limit` per sweep); the scheduler calls it every few minutes.
   * Each renewal is isolated: one that throws is logged (`subscriptions.renewal_threw`, with the subscription's id),
   * counted (`subscriptions.renewal.failed`) and reported, then left as it was, so the next sweep tries it again under
   * the same reference; the rest of the batch still renews. One summary line (`subscriptions.renewal_sweep`) is logged
   * per sweep with the counts: renewed, past due, canceled, skipped (the provider's answer is still pending) and
   * failed (threw).
   *
   * @returns the subscriptions after their renewal; one that threw is left out.
   */
  async renewDue(
    rules: SubscriptionRules,
    now: Date,
    limit = 100,
  ): Promise<readonly Subscription[]> {
    const due = await this.subscriptions.due(now, limit);
    const after: Subscription[] = [];
    let failed = 0;
    // In series on purpose: a store or provider driver is not assumed to take concurrent writes for one sweep.
    for (const subscription of due) {
      try {
        after.push(await this.renew(subscription, rules, now));
      } catch (error) {
        failed += 1;
        this.renewalThrew(subscription, error);
      }
    }
    // A pending answer leaves the subscription as it was, with a recheck time ahead: skipped on this sweep.
    const waiting = (subscription: Subscription): boolean =>
      subscription.status !== SubscriptionStatus.PastDue &&
      subscription.nextRetryAt !== undefined &&
      subscription.nextRetryAt.getTime() > now.getTime();
    const count = (status: SubscriptionStatus): number =>
      after.filter((subscription) => subscription.status === status && !waiting(subscription))
        .length;
    this.bound(Logger)?.info("subscriptions.renewal_sweep", {
      due: due.length,
      renewed: count(SubscriptionStatus.Active),
      pastDue: count(SubscriptionStatus.PastDue),
      canceled: count(SubscriptionStatus.Canceled),
      skipped: after.filter(waiting).length,
      failed,
    });
    return after;
  }

  /** Renews, retries or ends one due subscription. */
  async renew(
    subscription: Subscription,
    rules: SubscriptionRules,
    now: Date,
  ): Promise<Subscription> {
    if (subscription.cancelAtPeriodEnd && RENEWING.has(subscription.status))
      return this.save({
        ...subscription,
        status: SubscriptionStatus.Canceled,
        canceledAt: subscription.currentPeriodEnd,
      });
    const price = await this.requirePrice(subscription.pendingPriceId ?? subscription.priceId);
    if (subscription.method === undefined) return this.failed(subscription, rules, now);
    const answer = await this.payments.renew({
      reference: `${subscription.id}:${subscription.currentPeriodEnd.getTime()}:${subscription.failedAttempts}`,
      amount: price.amount,
      method: subscription.method,
      description: price.planCode,
    });
    if (answer.outcome === RenewalOutcome.Pending)
      return this.save({
        ...subscription,
        nextRetryAt: new Date(now.getTime() + PENDING_RECHECK_MS),
      });
    if (answer.outcome === RenewalOutcome.Failed)
      return this.failed(subscription, rules, now, answer.declineCode);
    const start =
      subscription.status === SubscriptionStatus.PastDue ? now : subscription.currentPeriodEnd;
    const {
      nextRetryAt: _retry,
      pastDueSince: _since,
      pendingPriceId: _pending,
      declineCode: _decline,
      ...rest
    } = subscription;
    // `trialEndsAt` stays: it is the record that this customer had their trial (`Subscriptions#hasTrialed`).
    return this.save({
      ...rest,
      priceId: price.id,
      status: SubscriptionStatus.Active,
      currentPeriodStart: start,
      currentPeriodEnd: addInterval(start, price.interval, price.intervalCount),
      failedAttempts: 0,
      ...(answer.method === undefined ? {} : { method: answer.method }),
    });
  }

  /**
   * Switches to `priceId` from the next renewal; the current period stays as paid. Only a trialing, active or paused
   * subscription may change: an incomplete or past-due one first pays what it owes (its open hosted page charges the
   * current price, so a change then would activate a period of one price paid at another), and a canceled one has
   * ended.
   *
   * @throws SubscriptionNotFoundError; SubscriptionPriceNotFoundError; SubscriptionStateError when it is incomplete,
   *         past due or canceled.
   */
  async changePlan(subscriptionId: string, priceId: string): Promise<Subscription> {
    const subscription = await this.require(subscriptionId);
    if (!PLAN_CHANGEABLE.has(subscription.status))
      throw SubscriptionStateError.create({ status: subscription.status });
    await this.requirePrice(priceId);
    if (priceId === subscription.priceId) {
      const { pendingPriceId: _pending, ...rest } = subscription;
      return this.save(rest);
    }
    return this.save({ ...subscription, pendingPriceId: priceId });
  }

  /**
   * Cancels at the period's end (access to it stays) or now.
   *
   * @throws SubscriptionNotFoundError.
   */
  async cancel(subscriptionId: string, atPeriodEnd: boolean, now: Date): Promise<Subscription> {
    const subscription = await this.require(subscriptionId);
    if (subscription.status === SubscriptionStatus.Canceled) return subscription;
    if (atPeriodEnd && RENEWING.has(subscription.status))
      return this.save({ ...subscription, cancelAtPeriodEnd: true });
    const { nextRetryAt: _retry, ...rest } = subscription;
    return this.save({
      ...rest,
      status: SubscriptionStatus.Canceled,
      canceledAt: now,
      cancelAtPeriodEnd: false,
    });
  }

  /**
   * Pauses an active subscription: nothing renews until it resumes.
   *
   * @throws SubscriptionNotFoundError; SubscriptionStateError unless it is active.
   */
  async pause(subscriptionId: string, now: Date): Promise<Subscription> {
    const subscription = await this.require(subscriptionId);
    if (subscription.status !== SubscriptionStatus.Active)
      throw SubscriptionStateError.create({ status: subscription.status });
    return this.save({ ...subscription, status: SubscriptionStatus.Paused, pausedAt: now });
  }

  /**
   * Undoes a cancellation at the period's end, or resumes a paused subscription with its period's end moved by the
   * paused time.
   *
   * @throws SubscriptionNotFoundError; SubscriptionStateError when there is nothing to resume.
   */
  async resume(subscriptionId: string, now: Date): Promise<Subscription> {
    const subscription = await this.require(subscriptionId);
    if (subscription.status === SubscriptionStatus.Paused) {
      const paused = now.getTime() - (subscription.pausedAt ?? now).getTime();
      const { pausedAt: _paused, ...rest } = subscription;
      return this.save({
        ...rest,
        status: SubscriptionStatus.Active,
        currentPeriodEnd: new Date(subscription.currentPeriodEnd.getTime() + paused),
      });
    }
    if (subscription.cancelAtPeriodEnd && RENEWING.has(subscription.status))
      return this.save({ ...subscription, cancelAtPeriodEnd: false });
    throw SubscriptionStateError.create({ status: subscription.status });
  }

  /**
   * Replaces the saved method renewals charge (a past-due subscription is retried at the next sweep).
   *
   * @throws SubscriptionNotFoundError.
   */
  async updateMethod(
    subscriptionId: string,
    method: SavedMethod,
    now: Date,
  ): Promise<Subscription> {
    const subscription = await this.require(subscriptionId);
    return this.save({
      ...subscription,
      method,
      ...(subscription.status === SubscriptionStatus.PastDue ? { nextRetryAt: now } : {}),
    });
  }

  /** The customer's subscriptions that have not ended. */
  async ofCustomer(customerId: string): Promise<readonly Subscription[]> {
    return this.subscriptions.ofCustomer(customerId);
  }

  /**
   * The subscription with id `id`.
   *
   * @throws SubscriptionNotFoundError.
   */
  async require(id: string): Promise<Subscription> {
    const found = await this.subscriptions.find(id);
    if (found === null) throw SubscriptionNotFoundError.create();
    return found;
  }

  /**
   * A failed renewal: past due with the next retry, or canceled after the last one. `declineCode` (the provider's
   * reason) replaces the last one; a failure with none (no saved method) drops it, so a stale reason never shows.
   */
  private failed(
    subscription: Subscription,
    rules: SubscriptionRules,
    now: Date,
    declineCode?: string,
  ): Promise<Subscription> {
    const attempts = subscription.failedAttempts + 1;
    const since = subscription.pastDueSince ?? now;
    const day = rules.retryDays[attempts - 1];
    const { declineCode: _previous, ...current } = subscription;
    const reason = declineCode === undefined ? {} : { declineCode };
    if (day === undefined) {
      const { nextRetryAt: _retry, ...rest } = current;
      return this.save({
        ...rest,
        status: SubscriptionStatus.Canceled,
        canceledAt: now,
        failedAttempts: attempts,
        pastDueSince: since,
        ...reason,
      });
    }
    return this.save({
      ...current,
      status: SubscriptionStatus.PastDue,
      failedAttempts: attempts,
      pastDueSince: since,
      nextRetryAt: new Date(since.getTime() + day * DAY_MS),
      ...reason,
    });
  }

  /**
   * Records a renewal that threw: a warning with the subscription's id (a log field, never a label), one on the
   * failure counter labelled by the refusal's code (or `unexpected`), and a report. Each port is skipped when unbound.
   */
  private renewalThrew(subscription: Subscription, error: unknown): void {
    const code = isRefusal(error) ? error.code : UNEXPECTED;
    this.bound(Logger)?.warn("subscriptions.renewal_threw", {
      subscriptionId: subscription.id,
      status: subscription.status,
      error: code,
    });
    this.bound(Metrics)?.counter(RENEWAL_FAILED_METRIC, 1, { error: code });
    this.bound(ErrorReporter)?.report(error);
  }

  /** The bound instance of `port` in the injected container, or `undefined` when there is none. */
  private bound<T extends object>(port: AnyClass<T>): T | undefined {
    const container = this.container;
    if (container === undefined) return undefined;
    try {
      return container.has(port) ? container.get(port) : undefined;
    } catch {
      // A port that cannot be built (a request-scoped one read from a singleton) is skipped like an unbound one.
      return undefined;
    }
  }

  /** Opens a hosted payment for `price` that saves the method. */
  private async hostedPayment(
    subscription: Subscription,
    price: SubscriptionPrice,
    pages: Pick<StartSubscription, "returnUrl" | "cancelUrl" | "locale">,
    reference: string,
  ): Promise<HostedPayment> {
    return this.payments.checkout({
      reference,
      market: subscription.market,
      amount: price.amount,
      description: price.planCode,
      saveMethod: true,
      returnUrl: pages.returnUrl,
      cancelUrl: pages.cancelUrl,
      ...(pages.locale === undefined ? {} : { locale: pages.locale }),
    });
  }

  /**
   * The price with id `id`.
   *
   * @throws SubscriptionPriceNotFoundError.
   */
  private async requirePrice(id: string): Promise<SubscriptionPrice> {
    const price = await this.plans.price(id);
    if (price === null) throw SubscriptionPriceNotFoundError.create();
    return price;
  }

  /** Writes and returns `subscription`. */
  private async save(subscription: Subscription): Promise<Subscription> {
    await this.subscriptions.save(subscription);
    return subscription;
  }
}
