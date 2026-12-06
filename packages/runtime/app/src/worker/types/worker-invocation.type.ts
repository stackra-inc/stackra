/**
 * Stackra file contract:
 * Purpose: `WorkerInvocation`, one Worker invocation as the Workers service runtime passes it to its hooks: which
 *          handler runs (`fetch`, `queue` or `scheduled`), the raw bindings, the execution context and the
 *          correlation id every log line, refusal and report of the invocation carries.
 * Boundary: a type only. `env` is the raw bindings object the runtime handed the handler; code reads a binding through
 *           its package's config (a binding name), never by a literal name.
 * Runtime: worker
 * Governing contract: ADR 0542 (decision 1); ADR 0140 (correlation id); ADR 0297.
 */
import type { WorkerExecutionContext } from "#worker/types/worker-execution-context.type";

/** One `fetch`, `queue` or `scheduled` invocation. */
export interface WorkerInvocation {
  /** The handler that runs. */
  readonly kind: "fetch" | "queue" | "scheduled";

  /** The raw bindings of the invocation. */
  readonly env: Readonly<Record<string, unknown>>;

  /** The invocation's execution context (`waitUntil` for work after the answer). */
  readonly ctx: WorkerExecutionContext;

  /** The correlation id: the edge request id or `cf-ray` for `fetch`, a minted `req_` id otherwise. */
  readonly correlationId: string;
}
