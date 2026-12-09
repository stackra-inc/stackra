/**
 * Stackra file contract:
 * Purpose: `WorkerService`, the module default export of a generated Workers service entry: the `fetch`, `queue` and
 *          `scheduled` handlers the runtime calls.
 * Boundary: a type only. Each handler boots the container once per isolate, opens a request container and the
 *           invocation scopes, and never lets an error escape unreported: `fetch` answers the ADR 0140 envelope,
 *           `queue` settles each message the handler did not, as the shared `retryDecision` rules (STA-3965), `scheduled` rethrows after reporting so the runtime records the
 *           failed firing.
 * Runtime: worker
 * Governing contract: ADR 0542 (decision 1); ADR 0297.
 */
import type { WorkerExecutionContext } from "#worker/types/worker-execution-context.type";
import type { WorkerMessageBatch } from "#worker/types/worker-message-batch.type";
import type { WorkerScheduledController } from "#worker/types/worker-scheduled-controller.type";

/** The handlers of one Workers service. */
export interface WorkerService {
  /** Serves one HTTP request through the route table. */
  readonly fetch: (
    request: Request,
    env: unknown,
    ctx: WorkerExecutionContext,
  ) => Promise<Response>;

  /** Consumes one batch of a queue this Worker consumes. */
  readonly queue: (
    batch: WorkerMessageBatch,
    env: unknown,
    ctx: WorkerExecutionContext,
  ) => Promise<void>;

  /** Runs one Cron Trigger firing. */
  readonly scheduled: (
    controller: WorkerScheduledController,
    env: unknown,
    ctx: WorkerExecutionContext,
  ) => Promise<void>;
}
