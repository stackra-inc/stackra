/**
 * Stackra file contract:
 * Purpose: `relayOutbox`, one pass of the outbox relay on Workers: `OutboxRelayService.relay()` (claim due outbox rows,
 *          publish each through the `EventPublisher` port, which reaches Cloudflare Queues through the broker publisher,
 *          and settle them), run from the minute Cron Trigger instead of the engine target's endless `relay.work()`
 *          loop.
 * Boundary: one bounded pass per firing, so it fits a Worker's CPU limit; overlapping firings are safe because the
 *           relay claims rows with `SKIP LOCKED`. Answers how many rows it published. Structurally a
 *           `WorkerCronHandler` of @stackra/app/worker (the controller is unused).
 * Runtime: worker
 * Governing contract: ADR 0542 (decision 4); ADR 0511.
 */
import type { Container } from "@stackra/container";

/**
 * Publishes the due outbox rows once.
 *
 * @throws Error always, until lane `queue` (STA-3397) fills it.
 * @example
 * // .stackra/entry/worker.ts
 * crons: { "* * * * *": (controller, container) => relayOutbox(container).then(() => undefined) }
 */
export function relayOutbox(_container: Container): Promise<number> {
  throw new Error("not implemented in contract: relayOutbox (STA-3397, lane queue)");
}
