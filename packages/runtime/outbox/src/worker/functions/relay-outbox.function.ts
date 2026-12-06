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
 *           consumers and logger), as the engine target's boot connects it. The budget is measured on the bound
 *           `Clock` (the wall clock when none is bound). Answers how many messages and changes the passes handled. A
 *           store's or the lock's error propagates to the Cron Trigger, which logs it; the next firing tries again.
 *           Structurally the body of a `WorkerCronHandler` of @stackra/app/worker (the controller is unused).
 * Runtime: worker
 * Governing contract: ADR 0542 (decision 4); ADR 0511; ADR 0078 (the outbox relay).
 */
import type { Container } from "@stackra/container";
import { Clock } from "@stackra/contracts";

import { OutboxRelayService } from "#node/services/outbox-relay.service";
import { WORKER_RELAY_LIMITS } from "#worker/constants/worker-relay-limits.constant";

/**
 * Publishes the due outbox rows, pass after pass, within one firing's limits.
 *
 * @throws Error when `container` binds no `OutboxRelayService`; a store's or the lock's error.
 * @example
 * // .stackra/entry/worker.ts
 * crons: { "* * * * *": (controller, container) => relayOutbox(container).then(() => undefined) }
 */
export async function relayOutbox(container: Container): Promise<number> {
  const relay = container.get(OutboxRelayService);
  relay.connect(container);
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
