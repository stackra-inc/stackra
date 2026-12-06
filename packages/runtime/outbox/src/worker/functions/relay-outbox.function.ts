/**
 * Stackra file contract:
 * Purpose: `relayOutbox`, one pass of the outbox relay on Workers: `OutboxRelayService.relay()` (claim due outbox rows,
 *          publish each through the `EventPublisher` port, which reaches Cloudflare Queues through the broker publisher,
 *          and settle them, then a batch of changes to each bound change consumer), run from the minute Cron Trigger
 *          instead of the engine target's endless `relay.work()` loop.
 * Boundary: one bounded pass per firing (one batch of messages and one of changes), so it fits a Worker's CPU limit;
 *           overlapping firings are safe because the relay holds its lock and claims rows with `SKIP LOCKED`. The
 *           relay is connected to the invocation's container first (idempotent: its change consumers and logger), as
 *           the engine target's boot connects it. Answers how many messages and changes the pass handled. A store's or
 *           the lock's error propagates to the Cron Trigger, which logs it; the next firing tries again. Structurally
 *           the body of a `WorkerCronHandler` of @stackra/app/worker (the controller is unused).
 * Runtime: worker
 * Governing contract: ADR 0542 (decision 4); ADR 0511; ADR 0078 (the outbox relay).
 */
import type { Container } from "@stackra/container";

import { OutboxRelayService } from "#node/services/outbox-relay.service";

/**
 * Publishes the due outbox rows once.
 *
 * @throws Error when `container` binds no `OutboxRelayService`; a store's or the lock's error.
 * @example
 * // .stackra/entry/worker.ts
 * crons: { "* * * * *": (controller, container) => relayOutbox(container).then(() => undefined) }
 */
export async function relayOutbox(container: Container): Promise<number> {
  const relay = container.get(OutboxRelayService);
  relay.connect(container);
  return relay.relay();
}
