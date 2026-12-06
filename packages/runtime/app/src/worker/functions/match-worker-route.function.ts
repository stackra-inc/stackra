/**
 * Stackra file contract:
 * Purpose: `matchWorkerRoute`, the route of a request in a Workers service's route table: the first row whose method
 *          matches (or is `*`) and whose path template matches the request path, with the captured parameters.
 * Boundary: pure. A literal segment beats a `:name` segment, and both beat a trailing `/*`, whatever the table order,
 *           so the answer equals the engine router's for the same rows. A path that matches a template under another
 *           method only is reported by the caller as 405, a path that matches none as 404.
 * Runtime: worker
 * Governing contract: ADR 0542 (decision 1); `.agents/rules/http-conventions.md`.
 */
import type { WorkerRoute } from "#worker/types/worker-route.type";
import type { WorkerRouteMatch } from "#worker/types/worker-route-match.type";

/**
 * The matched route, or `undefined` when no row serves `method` on `pathname`.
 *
 * @throws Error always, until lane `router` (STA-3397) fills it.
 * @example
 * matchWorkerRoute(routes, "GET", "/notes/note_1"); // { route, params: { noteId: "note_1" } }
 */
export function matchWorkerRoute(
  _routes: readonly WorkerRoute[],
  _method: string,
  _pathname: string,
): WorkerRouteMatch | undefined {
  throw new Error("not implemented in contract: matchWorkerRoute (STA-3397, lane router)");
}
