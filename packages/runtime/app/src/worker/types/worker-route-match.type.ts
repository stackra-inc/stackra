/**
 * Stackra file contract:
 * Purpose: `WorkerRouteMatch`, the route `matchWorkerRoute` found for a request, with the path parameters its
 *          template captured.
 * Boundary: a type only.
 * Runtime: worker
 * Governing contract: ADR 0542 (decision 1).
 */
import type { WorkerRoute } from "#worker/types/worker-route.type";

/** A matched route. */
export interface WorkerRouteMatch {
  /** The route that matched. */
  readonly route: WorkerRoute;

  /** The `:name` segments of the template, decoded, and `rest` for a `/*` wildcard. */
  readonly params: Readonly<Record<string, string>>;
}
