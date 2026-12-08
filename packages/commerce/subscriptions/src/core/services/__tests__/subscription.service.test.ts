/**
 * Stackra file contract:
 * Purpose: unit tests of `SubscriptionService`: starting with a first payment or a trial, activation, renewals
 *          (charged once per period and attempt, on the period's end), dunning on the retry days and cancellation
 *          after the last, pending answers, plan changes at the next renewal (refused while a payment is owed),
 *          cancellation at the period's end or now, pause and resume, paying a past-due period and swapping the
 *          method, one trial per customer (kept after the first renewal), and a canceled subscription activated when
 *          its open page is paid after all.
 * Boundary: test only; the memory drivers and `FakeSubscriptionPayments` stand in for storage and the payments
 *           package.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-3541.
 */
import { Money } from "@stackra/money";
import type { SavedMethod } from "@stackra/payments/contracts";
import { describe, expect, it } from "@stackra/testing";

import { BillingInterval } from "#contracts/enums/billing-interval.enum";
import { RenewalOutcome } from "#contracts/enums/renewal-outcome.enum";
import { SubscriptionStatus } from "#contracts/enums/subscription-status.enum";
import type { SubscriptionPrice } from "#contracts/types/subscription-price.type";
import { MemorySubscriptionPlansDriver } from "#core/drivers/memory-subscription-plans.driver";
import { MemorySubscriptionsDriver } from "#core/drivers/memory-subscriptions.driver";
import { SubscriptionNotFoundError } from "#core/errors/subscription-not-found.error";
import { SubscriptionPriceNotFoundError } from "#core/errors/subscription-price-not-found.error";
import { SubscriptionStateError } from "#core/errors/subscription-state.error";
import { SubscriptionService } from "#core/services/subscription.service";
import type { SubscriptionRules } from "#core/types/subscription-rules.type";
import { FakeSubscriptionPayments } from "#testing/fake-subscription-payments.fake";

const DAY = 86_400_000;
const t0 = new Date("2026-01-15T10:00:00Z");
const rules: SubscriptionRules = { retryDays: [1, 3], graceDays: 7 };
const pages = { returnUrl: "https://app.test/billing/done", cancelUrl: "https://app.test/billing" };
const card: SavedMethod = {
  provider: "stripe",
  connectionId: "con_1",
  token: "pm_1",
  merchantInitiated: true,
};

const monthly: SubscriptionPrice = {
  id: "pro_monthly",
  planCode: "pro",
  amount: Money.ofMinor(9900, "SAR"),
  interval: BillingInterval.Month,
  intervalCount: 1,
  trialDays: 0,
};
const yearly: SubscriptionPrice = {
  ...monthly,
  id: "pro_yearly",
  interval: BillingInterval.Year,
  amount: Money.ofMinor(99_000, "SAR"),
};
const trial: SubscriptionPrice = { ...monthly, id: "pro_trial", trialDays: 14 };

/** `t0` plus `days`. */
function day(days: number): Date {
  return new Date(t0.getTime() + days * DAY);
}

/** The service over fresh fakes. */
function harness() {
  const plans = new MemorySubscriptionPlansDriver();
  plans.offer([monthly, yearly, trial]);
  const store = new MemorySubscriptionsDriver();
  const payments = new FakeSubscriptionPayments();
  const service = new SubscriptionService(store, plans, payments);
  return { plans, store, payments, service };
}

/** An active monthly subscription paid at `t0`. */
async function active() {
  const parts = harness();
  const { subscription } = await parts.service.start(
    { customerId: "usr_1", market: "sa", priceId: monthly.id, ...pages },
    t0,
  );
  const activated = await parts.service.paymentSucceeded(subscription.id, card, t0);
  return { ...parts, subscription: activated };
}

describe("SubscriptionService start and activation", () => {
  it("starts incomplete with a first payment that saves the method, then activates for a period", async () => {
    const { service, payments } = harness();
    const { subscription, payment } = await service.start(
      { customerId: "usr_1", market: "sa", priceId: monthly.id, ...pages, locale: "ar" },
      t0,
    );
    expect(subscription.status).toBe(SubscriptionStatus.Incomplete);
    expect(payment?.url).toContain(subscription.id);
    expect(payments.checkouts[0]).toMatchObject({
      market: "sa",
      saveMethod: true,
      locale: "ar",
      description: "pro",
    });
    const activated = await service.paymentSucceeded(subscription.id, card, t0);
    expect(activated).toMatchObject({
      status: SubscriptionStatus.Active,
      currentPeriodStart: t0,
      currentPeriodEnd: new Date("2026-02-15T10:00:00Z"),
      method: card,
    });
    expect(await service.paymentSucceeded(subscription.id, undefined, day(1))).toEqual(activated);
  });

  it("starts a trial with no payment and refuses an unknown price", async () => {
    const { service, payments } = harness();
    const { subscription, payment } = await service.start(
      { customerId: "usr_1", market: "sa", priceId: trial.id, ...pages },
      t0,
    );
    expect(payment).toBeUndefined();
    expect(subscription).toMatchObject({
      status: SubscriptionStatus.Trialing,
      trialEndsAt: day(14),
      currentPeriodEnd: day(14),
    });
    expect(payments.checkouts).toEqual([]);
    await expect(
      service.start({ customerId: "usr_1", market: "sa", priceId: "nope", ...pages }, t0),
    ).rejects.toThrow(SubscriptionPriceNotFoundError);
    await expect(service.require("sub_missing")).rejects.toThrow(SubscriptionNotFoundError);
  });
});

describe("SubscriptionService trials and late payments", () => {
  it("gives a trial once per customer, even after the first subscription ended", async () => {
    const { service, payments } = harness();
    const first = await service.start(
      { customerId: "usr_1", market: "sa", priceId: trial.id, ...pages },
      t0,
    );
    await service.cancel(first.subscription.id, false, day(1));
    const again = await service.start(
      { customerId: "usr_1", market: "sa", priceId: trial.id, ...pages },
      day(2),
    );
    expect(again.subscription.status).toBe(SubscriptionStatus.Incomplete);
    expect(again.subscription.trialEndsAt).toBeUndefined();
    expect(again.payment).toBeDefined();
    expect(payments.checkouts).toHaveLength(1);
    const other = await service.start(
      { customerId: "usr_2", market: "sa", priceId: trial.id, ...pages },
      day(2),
    );
    expect(other.subscription.status).toBe(SubscriptionStatus.Trialing);
  });

  it("keeps the trial's end after the first paid renewal", async () => {
    const { service } = harness();
    const { subscription } = await service.start(
      { customerId: "usr_1", market: "sa", priceId: trial.id, ...pages },
      t0,
    );
    await service.updateMethod(subscription.id, card, day(1));
    const [paid] = await service.renewDue(rules, day(14));
    expect(paid).toMatchObject({ status: SubscriptionStatus.Active, trialEndsAt: day(14) });
  });

  it("activates a canceled subscription whose open page was paid after all", async () => {
    const { service, payments, subscription } = await active();
    payments.next(RenewalOutcome.Failed, RenewalOutcome.Failed, RenewalOutcome.Failed);
    const end = subscription.currentPeriodEnd;
    await service.renewDue(rules, end);
    await service.payDue(subscription.id, pages);
    await service.renewDue(rules, new Date(end.getTime() + DAY));
    const [ended] = await service.renewDue(rules, new Date(end.getTime() + 3 * DAY));
    expect(ended?.status).toBe(SubscriptionStatus.Canceled);
    const paidLate = new Date(end.getTime() + 4 * DAY);
    const revived = await service.paymentSucceeded(subscription.id, card, paidLate);
    expect(revived).toMatchObject({
      status: SubscriptionStatus.Active,
      currentPeriodStart: paidLate,
      failedAttempts: 0,
      cancelAtPeriodEnd: false,
    });
    expect(revived.canceledAt).toBeUndefined();
    expect(revived.pastDueSince).toBeUndefined();
  });
});

describe("SubscriptionService renewals and dunning", () => {
  it("renews on the period's end, once per period, from the old end", async () => {
    const { service, payments, subscription } = await active();
    expect(await service.renewDue(rules, day(30))).toEqual([]);
    const [renewed] = await service.renewDue(rules, subscription.currentPeriodEnd);
    expect(renewed).toMatchObject({
      status: SubscriptionStatus.Active,
      currentPeriodStart: new Date("2026-02-15T10:00:00Z"),
      currentPeriodEnd: new Date("2026-03-15T10:00:00Z"),
    });
    expect(payments.renewals).toHaveLength(1);
    expect(payments.renewals[0]?.reference).toBe(
      `${subscription.id}:${subscription.currentPeriodEnd.getTime()}:0`,
    );
    expect(await service.renewDue(rules, subscription.currentPeriodEnd)).toEqual([]);
  });

  it("falls past due, retries on the retry days, and cancels after the last retry fails", async () => {
    const { service, payments, subscription } = await active();
    payments.next(RenewalOutcome.Failed, RenewalOutcome.Failed, RenewalOutcome.Failed);
    const end = subscription.currentPeriodEnd;
    const [first] = await service.renewDue(rules, end);
    expect(first).toMatchObject({
      status: SubscriptionStatus.PastDue,
      failedAttempts: 1,
      pastDueSince: end,
      nextRetryAt: new Date(end.getTime() + DAY),
    });
    const [second] = await service.renewDue(rules, new Date(end.getTime() + DAY));
    expect(second).toMatchObject({
      failedAttempts: 2,
      nextRetryAt: new Date(end.getTime() + 3 * DAY),
    });
    const [last] = await service.renewDue(rules, new Date(end.getTime() + 3 * DAY));
    expect(last).toMatchObject({ status: SubscriptionStatus.Canceled, failedAttempts: 3 });
    expect(new Set(payments.renewals.map((charge) => charge.reference)).size).toBe(3);
  });

  it("recovers a past-due subscription with a fresh period from the paid retry", async () => {
    const { service, payments, subscription } = await active();
    payments.next(RenewalOutcome.Failed, RenewalOutcome.Paid);
    const end = subscription.currentPeriodEnd;
    await service.renewDue(rules, end);
    const retryAt = new Date(end.getTime() + DAY);
    const [recovered] = await service.renewDue(rules, retryAt);
    expect(recovered).toMatchObject({
      status: SubscriptionStatus.Active,
      failedAttempts: 0,
      currentPeriodStart: retryAt,
    });
    expect(recovered?.pastDueSince).toBeUndefined();
  });

  it("asks again under the same reference while the answer is pending", async () => {
    const { service, payments, subscription } = await active();
    payments.next(RenewalOutcome.Pending, RenewalOutcome.Paid);
    const end = subscription.currentPeriodEnd;
    const [pending] = await service.renewDue(rules, end);
    expect(pending).toMatchObject({
      status: SubscriptionStatus.Active,
      nextRetryAt: new Date(end.getTime() + 3_600_000),
    });
    const [paid] = await service.renewDue(rules, new Date(end.getTime() + 3_600_000));
    expect(paid?.currentPeriodStart).toEqual(end);
    expect(payments.renewals.map((charge) => charge.reference)).toEqual([
      `${subscription.id}:${end.getTime()}:0`,
      `${subscription.id}:${end.getTime()}:0`,
    ]);
  });

  it("charges a trial at its end, and a trial with no method falls past due", async () => {
    const { service } = harness();
    const { subscription } = await service.start(
      { customerId: "usr_1", market: "sa", priceId: trial.id, ...pages },
      t0,
    );
    const [due] = await service.renewDue(rules, day(14));
    expect(due).toMatchObject({ status: SubscriptionStatus.PastDue, failedAttempts: 1 });
    const updated = await service.updateMethod(subscription.id, card, day(14));
    expect(updated.nextRetryAt).toEqual(day(14));
    const [paid] = await service.renewDue(rules, day(14));
    expect(paid).toMatchObject({ status: SubscriptionStatus.Active, currentPeriodStart: day(14) });
  });
});

describe("SubscriptionService portal changes", () => {
  it("switches the plan at the next renewal and drops a switch back to the same price", async () => {
    const { service, payments, subscription } = await active();
    const changed = await service.changePlan(subscription.id, yearly.id);
    expect(changed.pendingPriceId).toBe(yearly.id);
    expect((await service.changePlan(subscription.id, monthly.id)).pendingPriceId).toBeUndefined();
    await service.changePlan(subscription.id, yearly.id);
    const [renewed] = await service.renewDue(rules, subscription.currentPeriodEnd);
    expect(renewed).toMatchObject({
      priceId: yearly.id,
      currentPeriodEnd: new Date("2027-02-15T10:00:00Z"),
    });
    expect(renewed?.pendingPriceId).toBeUndefined();
    expect(payments.renewals[0]?.amount).toEqual(yearly.amount);
  });

  it("refuses a plan change while the first or a past-due payment is owed, so a page activates its own price", async () => {
    const { service, payments } = harness();
    const { subscription } = await service.start(
      { customerId: "usr_1", market: "sa", priceId: monthly.id, ...pages },
      t0,
    );
    await expect(service.changePlan(subscription.id, yearly.id)).rejects.toThrow(
      SubscriptionStateError,
    );
    const activated = await service.paymentSucceeded(subscription.id, card, t0);
    expect(activated).toMatchObject({
      priceId: monthly.id,
      currentPeriodEnd: new Date("2026-02-15T10:00:00Z"),
    });
    expect(activated.pendingPriceId).toBeUndefined();
    payments.next(RenewalOutcome.Failed);
    const [due] = await service.renewDue(rules, activated.currentPeriodEnd);
    expect(due?.status).toBe(SubscriptionStatus.PastDue);
    await service.payDue(subscription.id, pages);
    await expect(service.changePlan(subscription.id, yearly.id)).rejects.toThrow(
      SubscriptionStateError,
    );
    const paid = await service.paymentSucceeded(subscription.id, card, day(32));
    expect(paid).toMatchObject({ status: SubscriptionStatus.Active, priceId: monthly.id });
    expect(paid.pendingPriceId).toBeUndefined();
  });

  it("cancels at the period's end, resumes that, and cancels now", async () => {
    const { service, payments, subscription } = await active();
    const pending = await service.cancel(subscription.id, true, day(3));
    expect(pending).toMatchObject({ status: SubscriptionStatus.Active, cancelAtPeriodEnd: true });
    expect((await service.resume(subscription.id, day(4))).cancelAtPeriodEnd).toBe(false);
    await service.cancel(subscription.id, true, day(5));
    const [ended] = await service.renewDue(rules, subscription.currentPeriodEnd);
    expect(ended).toMatchObject({
      status: SubscriptionStatus.Canceled,
      canceledAt: subscription.currentPeriodEnd,
    });
    expect(payments.renewals).toEqual([]);
    const other = await active();
    const now = await other.service.cancel(other.subscription.id, false, day(2));
    expect(now).toMatchObject({ status: SubscriptionStatus.Canceled, canceledAt: day(2) });
    expect(await other.service.cancel(other.subscription.id, true, day(3))).toEqual(now);
    await expect(other.service.changePlan(other.subscription.id, yearly.id)).rejects.toThrow(
      SubscriptionStateError,
    );
  });

  it("pauses without renewing and resumes with the period moved by the paused time", async () => {
    const { service, subscription } = await active();
    await service.pause(subscription.id, day(10));
    expect(await service.renewDue(rules, day(40))).toEqual([]);
    const resumed = await service.resume(subscription.id, day(15));
    expect(resumed).toMatchObject({
      status: SubscriptionStatus.Active,
      currentPeriodEnd: new Date(subscription.currentPeriodEnd.getTime() + 5 * DAY),
    });
    await expect(service.resume(subscription.id, day(16))).rejects.toThrow(SubscriptionStateError);
    await service.cancel(subscription.id, false, day(16));
    await expect(service.pause(subscription.id, day(17))).rejects.toThrow(SubscriptionStateError);
  });

  it("opens a page to pay a past-due period, and refuses when nothing is owed", async () => {
    const { service, payments, subscription } = await active();
    await expect(service.payDue(subscription.id, pages)).rejects.toThrow(SubscriptionStateError);
    payments.next(RenewalOutcome.Failed);
    await service.renewDue(rules, subscription.currentPeriodEnd);
    const page = await service.payDue(subscription.id, pages);
    expect(page.reference).toContain(`${subscription.id}:due:`);
    expect(payments.checkouts.at(-1)?.saveMethod).toBe(true);
    const recovered = await service.paymentSucceeded(subscription.id, card, day(32));
    expect(recovered).toMatchObject({
      status: SubscriptionStatus.Active,
      currentPeriodStart: day(32),
      failedAttempts: 0,
    });
    expect(await service.ofCustomer("usr_1")).toHaveLength(1);
  });
});
