/**
 * Stackra file contract:
 * Purpose: `relayOutbox`, the outbox relay of one firing of the minute Cron Trigger on Workers: relay passes of
 *          `OutboxRelayService.relay()` (claim due outbox rows, publish each through the `EventPublisher` port, which
 *          reaches Cloudflare Queues through the broker publisher, and settle them, then a batch of changes to each
 *          bound change consumer) until a pass handles nothing, instead of the engine target's endless `relay.work()`
 *          loop, so a backlog drains within the firing rather than one batch a minute.
 * Boundary: bounded by `WORKER_RELAY_LIMITS` (at most five passes, none started 20 seconds after the firing began), so
 *           it fits a Cron Trigger's wall time and subrequest limits. Overlapping firings are safe because each pass
 *           holds the relay lock and claims rows with `SKIP LOCKED`; a pass that finds the lock held handles nothing
 *           and ends the firing. The relay is connected to the invocation's container first (idempotent: its change
 *           consumers and logger) with the deployment `identity` the generated entry writes, as the engine target's
 *           boot connects it: `service`, the member every envelope names as its verified producer, and `publishes`,
 *           the wire names that service publishes, so the relay dead-letters any other event (STA-1792). Without an
 *           identity envelopes name no producer and nothing is refused. The budget is measured on the bound
 *           `Clock` (the wall clock when none is bound). Answers how many messages and changes the passes handled. A
 *           store's or the lock's error propagates to the Cron Trigger, which logs it; the next firing tries again.
 *           Structurally the body of a `WorkerCronHandler` of @stackra/app/worker (the controller is unused).
 * Runtime: worker
 * Governing contract: ADR 0542 (decision 4); ADR 0511 (decision 11: the verified producer); ADR 0078 (the outbox
 *                     relay).
 */
import type { Container } from "@stackra/container";
import { Clock } from "@stackra/contracts";

import { OutboxRelayService } from "#node/services/outbox-relay.service";
import { WORKER_RELAY_LIMITS } from "#worker/constants/worker-relay-limits.constant";

/** The deployment identity a relay is connected with: `OutboxRelayService#connect`'s second argument. */
type RelayIdentity = Parameters<OutboxRelayService["connect"]>[1];

/**
 * Publishes the due outbox rows, pass after pass, within one firing's limits.
 *
 * @param container - the invocation's container, which binds the relay (and the `Clock`, when the budget reads one).
 * @param identity - the deployment identity: `service`, the member of the service this Worker runs, stamped on every
 *                   envelope as its producer; `publishes`, the wire names it publishes, so any other event message is
 *                   dead-lettered unpublished. The generated entry always writes both (STA-1792); none: envelopes name
 *                   no producer and no wire name is refused.
 * @throws Error when `container` binds no `OutboxRelayService`; a store's or the lock's error.
 * @example
 * // .stackra/entry/worker.ts
 * relay: (container) => relayOutbox(container, { service: "orders", publishes: ["orders.order.paid.v1"] }),
 */
export async function relayOutbox(container: Container, identity?: RelayIdentity): Promise<number> {
  const relay = container.get(OutboxRelayService);
  relay.connect(container, identity);
  const clock = container.has(Clock) ? container.get(Clock) : undefined;
  const now = (): number => (clock === undefined ? Date.now() : clock.now().getTime());
  const started = now();
  let handled = 0;
  for (let pass = 0; pass < WORKER_RELAY_LIMITS.maxPasses; pass += 1) {
    const count = await relay.relay();
    handled += count;
    // Nothing left (or another firing holds the lock), or the budget is spent: the next firing goes on.
    if (count === 0 || now() - started >= WORKER_RELAY_LIMITS.budgetMs) break;
  }
  return handled;
}
