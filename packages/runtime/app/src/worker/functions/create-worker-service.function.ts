/**
 * Stackra file contract:
 * Purpose: `createWorkerService`, the Workers target of a Stackra service (ADR 0542): returns the `WorkerService` whose
 *          `fetch` answers probes, the version route and WebSocket upgrades and serves the route table through
 *          `answerWorkerCall`; whose `queue` hands each batch to the handler of its queue; and whose `scheduled` hands
 *          each Cron Trigger firing to the handler of its cron expression.
 * Boundary: every handler boots the container from the generated wiring once per isolate (from the first invocation's
 *           bindings, after reading the Secrets Store refs), retries a failed boot on the next invocation, opens a
 *           request container per invocation, runs the invocation scopes around the work, and stamps the version
 *           header on every answer. Nothing a request or message carries can crash the isolate: `fetch` answers the
 *           ADR 0140 envelope (`answerFailure`), `queue` retries what it did not settle, `scheduled` reports and
 *           rethrows. No I/O object outlives the invocation that opened it. No Node API beyond `nodejs_compat`
 *           (AsyncLocalStorage) is used, and no Cloudflare type package is imported: the types are structural.
 * Runtime: worker
 * Governing contract: ADR 0542 (decisions 1, 2, 4 and 5); ADR 0297; ADR 0140; ADR 0437 (server-check order).
 */
import type { Wiring } from "@stackra/container";

import type { AppSections } from "#core/types/app-sections.type";
import type { WorkerService } from "#worker/types/worker-service.type";
import type { WorkerServiceOptions } from "#worker/types/worker-service-options.type";

/**
 * The Workers service of `wiring`.
 *
 * @throws Error always, until lane `router` (STA-3397) fills it.
 * @example
 * // .stackra/entry/worker.ts, written by gen
 * export default createWorkerService(wiring, { routes, queues, crons, scopes: [hyperdriveInvocation] });
 * export { LockObject } from "@stackra/locking/worker";
 */
export function createWorkerService(
  _wiring: Wiring & AppSections,
  _options: WorkerServiceOptions,
): WorkerService {
  throw new Error("not implemented in contract: createWorkerService (STA-3397, lane router)");
}
