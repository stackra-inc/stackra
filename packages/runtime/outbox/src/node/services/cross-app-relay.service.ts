/**
 * Stackra file contract:
 * Purpose: `CrossAppRelayService`, the producer's cross-app relay: on every tick one relay of the service, holding its
 *          own lock only for that step, leases the due deliveries (a batch per subscriber), then sends the subscribers
 *          in parallel and each subscriber's deliveries in order, with no transaction open, each as one signed `POST <inbox origin>/events/inbox` of the envelope. A
 *          2xx answer deletes the delivery; a network error, a timeout, a redirect, a 5xx, 408 or 429 retries it after
 *          the outbox's backoff and dead-letters it after the outbox's attempts; any other 4xx (a permanent refusal,
 *          401 and 422 among them) dead-letters it at once. A subscriber stops at its first failure in a tick, so a
 *          failing consumer never holds back a healthy one. Every dead letter is logged with subscriber, type and code.
 * Boundary: a platform service over the `DeliveryDriver`, `SubscriberSource` and `EventSigner` ports, @stackra/locking's
 *           `Locks`, the `Clock`, `EventsRelayConfig` and `outboundFetch` (a test stubs the global `fetch` it reads). The
 *           body is the stored envelope with `envelopeVersion` and without `producer` (the consumer sets it). Requests
 *           go only to a configured inbox origin, follow no redirect, are sent once (the outbox's own backoff owns the
 *           retries) and wait `deliveryTimeout` (10 seconds by default) at most; the lease, a batch at that timeout
 *           each plus one, outlasts a subscriber's batch, so a crash
 *           mid-send only delays its rows (delivery is at least once; the inbox deduplicates). Nothing of a body is
 *           kept or logged. A delivery
 *           whose subscriber the source no longer lists is dead-lettered (`unsubscribed`). A signing failure fails the
 *           tick (logged by `work`), spending no attempt. The deliveries are tenant-owned (ADR 0239 amendment, gaps A
 *           and C): the lease hands back ids, tenants and subscribers only, and each delivery is loaded and its outcome
 *           recorded in its tenant's isolation (`inRowOwner`, through the `CallIsolation` `connect` gives), each in a
 *           short transaction of its own while no transaction is open for the send. A leased row that does not load,
 *           or a tenant's row with no isolation bound, fails the tick (`ClaimNotLoadedError`,
 *           `RowIsolationMissingError`): it is never skipped. `connect` gives the logger, the isolation and the
 *           `HeartbeatService` of @stackra/queue; without it only platform rows are sent. Every tick that took the lock
 *           and completed its sends beats the `cross-app-relay` heartbeat without waiting for it (ADR 0184 decision 4);
 *           a failed tick does not, and neither does one another relay held the lock for, so a stuck relay is not
 *           hidden by its replicas' beats.
 * Runtime: node
 * Governing contract: ADR 0511 (decisions 12, 13 and 16, amendment of 2026-11-02); ADR 0078 (decision 4); ADR 0149
 *                     (one runner under a lock); ADR 0148 (backoff); ADR 0239 (2026-11-07 amendment, gaps A and C);
 *                     ADR 0184 (decision 4: heartbeats); ADR 0260 (amendment 2026-12-09, STA-3923: the request is
 *                     bounded by `EventsRelayConfig.deliveryTimeout`).
 */
import { ClaimNotLoadedError, inRowOwner } from "@stackra/actions";
import type { Resolver } from "@stackra/actions";
import { CallIsolation } from "@stackra/actions/contracts";
import { Service } from "@stackra/container";
import { backoffDelay, Duration, Logger } from "@stackra/contracts";
import type { Clock } from "@stackra/contracts";
import { isRefusal } from "@stackra/errors";
import type { Locks } from "@stackra/locking";
import { HeartbeatService, JOB_BACKOFF } from "@stackra/queue";
import { outboundFetch, RequestTimedOutError } from "@stackra/transport";

import type { EventsRelayConfig } from "#config/events-relay.config";
import type {
  Delivery,
  DeliveryClaim,
  DeliveryDriver,
  DeliveryError,
  EventSigner,
  SubscriberSource,
} from "#contracts/index";
import { CROSS_APP_DEFAULTS } from "#core/constants/cross-app-defaults.constant";
import { OUTBOX_ACTOR_ID } from "#core/constants/outbox-actor-id.constant";
import { OUTBOX_DEFAULTS } from "#core/constants/outbox-defaults.constant";
import { OUTBOX_LOG_EVENTS } from "#core/constants/outbox-log-events.constant";
import { RELAY_HEARTBEATS } from "#core/constants/relay-heartbeats.constant";
import { pauseFor } from "#core/functions/pause-for.function";

/** Whether an answered status is worth another attempt: a 4xx other than 408 and 429 is a permanent refusal. */
function retryable(status: number): boolean {
  return status < 400 || status >= 500 || status === 408 || status === 429;
}

/**
 * Relays cross-app deliveries.
 *
 * @example
 * relay.connect(container);
 * await relay.work({ signal: shutdown.signal });
 */
export class CrossAppRelayService extends Service {
  /** Where deliveries are stored. */
  private readonly driver: DeliveryDriver;

  /** Each subscriber's inbox origin. */
  private readonly source: SubscriberSource;

  /** Signs each request as the producer. */
  private readonly signer: EventSigner;

  /** Keeps one cross-app relay per service running a tick. */
  private readonly locks: Locks;

  /** Reads "now" for a tick, a signature and a retry. */
  private readonly clock: Clock;

  /** The configuration holding the delivery timeout. */
  private readonly config: EventsRelayConfig;

  /** Set by `connect`. */
  private resolver: Resolver | undefined;

  /**
   * @param driver - the delivery store.
   * @param source - the subscribers and their inbox origins.
   * @param signer - the producer's request signer.
   * @param locks - the locks one tick holds.
   * @param clock - the time source of ticks, signatures and retries.
   * @param config - the cross-app relay configuration; its `deliveryTimeout` bounds each request.
   */
  constructor(
    driver: DeliveryDriver,
    source: SubscriberSource,
    signer: EventSigner,
    locks: Locks,
    clock: Clock,
    config: EventsRelayConfig,
  ) {
    super();
    this.driver = driver;
    this.source = source;
    this.signer = signer;
    this.locks = locks;
    this.clock = clock;
    this.config = config;
  }

  /** Resolves the logger and the isolation from `resolver` (a booted container or a testing app). */
  connect(resolver: Resolver): void {
    this.resolver = resolver;
  }

  /**
   * One tick: when no other cross-app relay holds the lock, leases the due deliveries in one short step and releases
   * the lock; then, with no transaction open, sends them, subscribers in parallel and each subscriber's in order up to
   * its first failure, recording each outcome on its own. A row left unsent (a failure before it, a crash) is due
   * again when its lease ends.
   *
   * Once it completes, having taken the lock, it beats the `cross-app-relay` heartbeat through the bound
   * `HeartbeatService`, without waiting; a tick another relay held the lock for does not beat (that relay beats).
   *
   * @returns how many deliveries the tick tried; `0` when none was due or another relay held the lock.
   * @throws Error a store's, the signer's or the lock's error.
   */
  async relay(): Promise<number> {
    const now = this.clock.now();
    // A batch sent in order at the timeout each, plus one, so no other relay takes a row still in flight.
    const lease =
      Duration.toMilliseconds(this.config.deliveryTimeout) * (CROSS_APP_DEFAULTS.batchSize + 1);
    const until = new Date(now.getTime() + lease);
    let leased: readonly DeliveryClaim[] = [];
    const ran = await this.locks.tryWith(
      CROSS_APP_DEFAULTS.lockKey,
      OUTBOX_DEFAULTS.lockTtl,
      async () => {
        leased = await this.driver.lease(now, CROSS_APP_DEFAULTS.batchSize, until);
      },
    );
    const bySubscriber = new Map<string, DeliveryClaim[]>();
    for (const delivery of leased)
      bySubscriber.set(delivery.subscriber, [
        ...(bySubscriber.get(delivery.subscriber) ?? []),
        delivery,
      ]);
    const counts = await Promise.all(
      [...bySubscriber.values()].map((deliveries) => this.deliverInOrder(deliveries, now)),
    );
    const resolver = this.resolver;
    if (ran && resolver?.has(HeartbeatService) === true)
      void resolver.get(HeartbeatService).beat(RELAY_HEARTBEATS.crossApp);
    return counts.reduce((sum, count) => sum + count, 0);
  }

  /**
   * Ticks until `signal` aborts, pausing the poll interval after a tick that tried nothing; a tick that fails is logged
   * and paused after the same way.
   */
  async work(options: { readonly signal: AbortSignal }): Promise<void> {
    while (!options.signal.aborted) {
      try {
        if ((await this.relay()) === 0)
          await pauseFor(options.signal, OUTBOX_DEFAULTS.pollInterval);
      } catch (error) {
        this.logger()?.error(OUTBOX_LOG_EVENTS.crossAppRelayFailed, { cause: error });
        await pauseFor(options.signal, OUTBOX_DEFAULTS.pollInterval);
      }
    }
  }

  /** Sends one subscriber's `deliveries` in order, stopping at the first that fails; how many it tried. */
  private async deliverInOrder(deliveries: readonly DeliveryClaim[], now: Date): Promise<number> {
    let tried = 0;
    for (const delivery of deliveries) {
      tried += 1;
      if (!(await this.deliver(delivery, now))) break;
    }
    return tried;
  }

  /**
   * Loads one leased delivery in its tenant, sends it and records how it went there; whether the consumer took it.
   *
   * @throws ClaimNotLoadedError when the leased delivery does not load in its tenant.
   * @throws RowIsolationMissingError when it has a tenant and no `CallIsolation` is bound.
   */
  private async deliver(claim: DeliveryClaim, now: Date): Promise<boolean> {
    const delivery = await this.inOwner(claim, () => this.driver.load(claim.id));
    if (delivery === undefined) throw ClaimNotLoadedError.create({ id: claim.id });
    const subscriber = (await this.source.subscribersOf(delivery.type)).find(
      (each) => each.member === delivery.subscriber,
    );
    if (subscriber === undefined) {
      await this.dead(claim, delivery, { code: "unsubscribed" }, now);
      return false;
    }
    const body = JSON.stringify(delivery.envelope);
    const headers = await this.signer.sign(delivery.id, now, body);
    let failure: DeliveryError;
    try {
      const response = await outboundFetch(
        new URL(CROSS_APP_DEFAULTS.inboxPath, subscriber.inbox),
        {
          name: "outbox.cross_app_relay",
          timeout: this.config.deliveryTimeout,
          // Once: the outbox's attempts and backoff own the retries, and count each one.
          attempts: 1,
          method: "POST",
          headers: { ...headers, "content-type": "application/json" },
          body,
          redirect: "manual",
        },
      );
      await response.body?.cancel();
      if (response.status >= 200 && response.status < 300) {
        await this.inOwner(claim, () => this.driver.remove(delivery.id));
        return true;
      }
      failure = { code: "http_status", status: response.status };
      if (!retryable(response.status)) {
        await this.dead(claim, delivery, failure, now);
        return false;
      }
    } catch (error) {
      failure = { code: isRefusal(error, RequestTimedOutError) ? "timeout" : "network" };
    }
    const attempt = delivery.attempts + 1;
    if (attempt >= OUTBOX_DEFAULTS.attempts) {
      await this.dead(claim, delivery, failure, now);
      return false;
    }
    const availableAt = new Date(
      now.getTime() + backoffDelay({ ...JOB_BACKOFF, backoff: OUTBOX_DEFAULTS.backoff }, attempt),
    );
    await this.inOwner(claim, () => this.driver.retry(delivery.id, availableAt, failure));
    return false;
  }

  /** Dead-letters `delivery` with `failure` in its tenant and logs it by subscriber, type and code. */
  private async dead(
    claim: DeliveryClaim,
    delivery: Delivery,
    failure: DeliveryError,
    now: Date,
  ): Promise<void> {
    await this.inOwner(claim, () => this.driver.deadLetter(delivery.id, failure, now));
    this.logger()?.error(OUTBOX_LOG_EVENTS.deliveryDead, {
      deliveryId: delivery.id,
      subscriber: delivery.subscriber,
      type: delivery.type,
      attempts: delivery.attempts + 1,
      code: failure.code,
      ...(failure.status === undefined ? {} : { status: failure.status }),
    });
  }

  /** Runs `work` in the owner of `claim`, through the connected isolation when there is one. */
  private inOwner<T>(claim: DeliveryClaim, work: () => Promise<T>): Promise<T> {
    const isolation =
      this.resolver?.has(CallIsolation) === true ? this.resolver.get(CallIsolation) : undefined;
    return inRowOwner(isolation, OUTBOX_ACTOR_ID, claim.ownerId, claim.id, work);
  }

  /** The bound logger, when there is one. */
  private logger(): Logger | undefined {
    const resolver = this.resolver;
    return resolver?.has(Logger) === true ? resolver.get(Logger) : undefined;
  }
}
