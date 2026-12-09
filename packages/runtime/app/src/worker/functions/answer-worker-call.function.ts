/**
 * Stackra file contract:
 * Purpose: `answerWorkerCall`, the Fetch-native answer of one matched route in a Workers service: what the engine
 *          target's generated `answerHttp` and `answerCall` do, with no Node or engine type. It answers `OPTIONS`
 *          with 204 and `corsHeaders(request, CorsConfig)`, builds the `GuardedCallOptions` (the request guards of the
 *          request container sorted by order, `CallAuthenticator`, `VisitorIdentityService`, `HttpConfig.maxBodyBytes`,
 *          the route's path, anonymous flag, action, input and raw flag, its `execute` over the request container, and
 *          the peer address Cloudflare names in `CF-Connecting-IP`, STA-3968)
 *          and calls `serveGuardedCall`, then merges the CORS headers (`Vary` appended, never replaced) and
 *          `apiCacheControl` (`private, no-store` for a signed-in request or an answer that sets a cookie) into the
 *          answer.
 * Boundary: the auth, scope, tenant, validation, idempotency, rate-limit and error-envelope behaviour is the engine
 *           target's, because the same `serveGuardedCall` and `ActionPipeline` run: parity is tested on the same rows
 *           (`answer-worker-call.parity.test.ts`). A throw that is not a refusal is answered by `answerFailure` (500,
 *           `internal`, the invocation's correlation id) and reported once to the container's `ErrorReporter`; a
 *           failure before the call (no `CorsConfig` bound) is answered the same way without CORS headers, as the
 *           engine's refused run is. The request's body is read once, by `serveGuardedCall`, under the cap. It imports
 *           the worker-safe server modules directly (`#server/functions/...`, `#server/services/...`), never the
 *           `./server` barrel, so `createApp`'s `process` use and `nodeBodyStream`'s `node:stream` stay out of a Worker
 *           bundle; what those modules reach under `nodejs_compat` is `node:async_hooks` (the forwarded-token holder)
 *           and Web Crypto only.
 * Runtime: worker
 * Governing contract: ADR 0542 (decision 1); ADR 0437; ADR 0140; ADR 0457 (request guards); ADR 0327 (scope); ADR 0325
 *                     (rule 22: signed-in answers private); ADR 0237 (STA-2577 note: every adapter is raw); ADR 0217
 *                     (amendment of 2026-12-09: the client address, STA-3968).
 */
import type { Container } from "@stackra/container";
import { ErrorReporter } from "@stackra/errors/contracts";

import { CorsConfig } from "#config/cors.config";
import { HttpConfig } from "#config/http.config";
import { VisitorConfig } from "#config/visitor.config";
import { ConsoleErrorReporterDriver } from "#core/drivers/console-error-reporter.driver";
import { answerFailure } from "#server/functions/answer-failure.function";
import { apiCacheControl } from "#server/functions/api-cache-control.function";
import { corsHeaders } from "#server/functions/cors-headers.function";
import { serveGuardedCall } from "#server/functions/serve-guarded-call.function";
import { CallAuthenticator } from "#server/services/call-authenticator.service";
import { VisitorIdentityService } from "#server/services/visitor-identity.service";
import { runRequestGuards } from "#worker/functions/run-request-guards.function";
import type { WorkerInvocation } from "#worker/types/worker-invocation.type";
import type { WorkerRouteMatch } from "#worker/types/worker-route-match.type";

/** The reporter of `container`: the bound `ErrorReporter`, else the console one, as `bootApp` chooses. */
function reporterOf(container: Pick<Container, "get" | "has">): ErrorReporter {
  return container.has(ErrorReporter)
    ? container.get(ErrorReporter)
    : new ConsoleErrorReporterDriver();
}

/**
 * The answer of `request` on `match`, run in `container` (the invocation's request container).
 *
 * @param request - the request as the runtime handed it, body unread.
 * @param match - the route `matchWorkerRoute` found.
 * @param container - the invocation's request container.
 * @param invocation - the invocation, whose correlation id every error answer carries.
 * @example
 * const match = matchWorkerRoute(routes, request.method, new URL(request.url).pathname);
 * if (match !== undefined) return answerWorkerCall(request, match, container, invocation);
 */
export async function answerWorkerCall(
  request: Request,
  match: WorkerRouteMatch,
  container: Container,
  invocation: WorkerInvocation,
): Promise<Response> {
  const { correlationId } = invocation;
  const { route } = match;
  try {
    const cors = corsHeaders(request, container.get(CorsConfig));
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    let answered: Response;
    try {
      answered = await serveGuardedCall({
        request,
        correlationId,
        path: route.path,
        anonymous: route.anonymous,
        action: route.action,
        input: route.input,
        raw: route.raw === true,
        maxBodyBytes: container.get(HttpConfig).maxBodyBytes,
        guard: (guarded) => runRequestGuards(guarded, container),
        authenticate: (credentials) => new CallAuthenticator(container).authenticate(credentials),
        visitor: (guarded) =>
          new VisitorIdentityService(container.get(VisitorConfig)).resolve(guarded),
        // The Worker's peer: Cloudflare sets `CF-Connecting-IP` at its edge and overwrites a client's copy, and the
        // product's API gateway forwards it as Cloudflare set it (STA-3968). An edge-signed address wins over it.
        remoteAddress: request.headers.get("cf-connecting-ip") ?? undefined,
        // serveGuardedCall resolves an action's or a query's signed-in caller's scope over this container (STA-3274).
        container,
        execute: (input, actor, guarded, call) =>
          route.execute(container, input, actor, guarded, call),
      });
    } catch (error) {
      answered = answerFailure(error, { correlationId, reporter: reporterOf(container) });
    }
    // A fetched or raw answer's headers may be immutable: copy it once.
    const response = new Response(answered.body, answered);
    for (const [name, value] of cors)
      if (name === "vary") response.headers.append(name, value);
      else response.headers.set(name, value);
    const cacheControl = apiCacheControl(request, response);
    if (cacheControl !== undefined) response.headers.set("cache-control", cacheControl);
    return response;
  } catch (error) {
    // Failed around the call (no CORS config bound): no CORS headers, as the engine's refused run.
    return answerFailure(error, { correlationId, reporter: reporterOf(container) });
  }
}
