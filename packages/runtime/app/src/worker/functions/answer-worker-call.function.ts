/**
 * Stackra file contract:
 * Purpose: `answerWorkerCall`, the Fetch-native answer of one matched route in a Workers service: what the engine
 *          target's generated `answerHttp` and `answerCall` do, with no Node or engine type. It answers `OPTIONS`
 *          with CORS, builds the `GuardedCallOptions` (the request guards of the request container sorted by order,
 *          `CallAuthenticator`, `VisitorIdentityService`, `HttpConfig.maxBodyBytes`) and calls `serveGuardedCall`,
 *          then merges CORS and `apiCacheControl` into the answer.
 * Boundary: the auth, scope, tenant, validation, idempotency, rate-limit and error-envelope behaviour is the engine
 *           target's, because the same `serveGuardedCall` and `ActionPipeline` run: parity is tested on the same rows.
 *           A throw that is not a refusal is answered by `answerFailure` (500, `internal`, the correlation id) and
 *           reported once. It imports the worker-safe server modules directly (`#server/functions/...`), never the
 *           `./server` barrel, so `createApp`'s `process` use stays out of a Worker bundle.
 * Runtime: worker
 * Governing contract: ADR 0542 (decision 1); ADR 0437; ADR 0140; ADR 0457 (request guards); ADR 0327 (scope).
 */
import type { Container } from "@stackra/container";

import type { WorkerInvocation } from "#worker/types/worker-invocation.type";
import type { WorkerRouteMatch } from "#worker/types/worker-route-match.type";

/**
 * The answer of `request` on `match`, run in `container` (the invocation's request container).
 *
 * @throws Error always, until lane `router` (STA-3397) fills it.
 * @example
 * const match = matchWorkerRoute(routes, request.method, new URL(request.url).pathname);
 * if (match !== undefined) return answerWorkerCall(request, match, container, invocation);
 */
export function answerWorkerCall(
  _request: Request,
  _match: WorkerRouteMatch,
  _container: Container,
  _invocation: WorkerInvocation,
): Promise<Response> {
  throw new Error("not implemented in contract: answerWorkerCall (STA-3397, lane router)");
}
