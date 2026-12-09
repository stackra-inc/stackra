/**
 * Stackra file contract:
 * Purpose: `WorkerRoute`, one row of the route table gen writes for a Workers service (`.stackra/worker/routes.ts`):
 *          the HTTP method and path template, whether it lists the anonymous actor, whether it is a raw controller,
 *          the action and input classes, and the `execute` body that runs the call.
 * Boundary: a type only. The rows are the same rows `emitEncoreApi` prints for the engine (`encoreAdapterTargets`), so
 *           both targets serve the same calls; `execute` is the same body too (`new ActionPipeline(container)
 *           .execute(...)`, or `container.get(Controller).handle(request)` for a controller), so this package needs
 *           no import of @stackra/actions. Path templates use `:name` segments and a trailing `/*` wildcard.
 * Runtime: worker
 * Governing contract: ADR 0542 (decision 1); ADR 0237 (STA-2577 note: every generated adapter is raw).
 */
import type { AnyClass, Container } from "@stackra/container";
import type { Actor } from "@stackra/contracts";

import type { ServedCallOptions } from "#server/types/served-call-options.type";

/** One route of a Workers service. */
export interface WorkerRoute {
  /** The HTTP method in upper case, or `*` for a controller that answers every method. */
  readonly method: string;

  /** The path template (`/orders/:orderId`, `/files/*`). */
  readonly path: string;

  /** True when the call lists the anonymous actor. */
  readonly anonymous: boolean;

  /** True for a hand-written controller: no body parsing, `execute` answers a `Response`. */
  readonly raw?: boolean;

  /** The action or query class, absent for a controller. */
  readonly action?: AnyClass;

  /** The input schema class that types a GET or DELETE query string. */
  readonly input?: AnyClass;

  /**
   * Runs the call; the arguments are exactly what `serveGuardedCall` hands its `execute` seam, plus the container: the
   * last is the request's correlation id, the pipeline's `callId`.
   */
  readonly execute: (
    container: Pick<Container, "get" | "has">,
    input: unknown,
    actor: Actor,
    request: Request,
    call: ServedCallOptions | undefined,
    callId: string,
  ) => Promise<unknown>;
}
