/**
 * Stackra file contract:
 * Purpose: `serveGuardedCall`, the one path every generated HTTP adapter answers through, in a fixed order: read the
 *          body once under the cap (413 before any guard) and within the body read deadline (408 before any guard, so
 *          a slow upload never holds its load-shedding place past it, STA-1467), run every request guard on a request carrying the exact
 *          bytes, authenticate (an `Authorization` header is verified and never downgraded to anonymous; none is the
 *          anonymous actor only where the call lists it, else 401; an action that declares `credentials: "ignore"`, or a call
 *          the adapter states it for (an inbound webhook), reads no credential and runs anonymous; an anonymous actor is the visitor its signed token names, and an answer to
 *          a new or re-signed visitor carries the token back in a header and an httpOnly cookie; an API key's call
 *          carries its key's call options to the call; an anonymous call acts in the tenant the edge signed, and a
 *          credential whose tenant differs from it is 403), parse the input (JSON body, or the query string for
 *          GET and DELETE typed by the input schema, then the path parameters), resolve a signed-in caller's scope for an
 *          action or a query (`servedCallOptions` over the shared `resolveCallerScope`, STA-3274; a raw controller takes
 *          none), run the call, and answer: output as 200 JSON, a refusal as its kind's status with its envelope and the
 *          call's `correlationId` (`answerRefusal`), and a `stream: true` action's stream as server-sent events
 *          (`eventStreamResponse`), which still carries the visitor's token. Given `metrics`, every answer is recorded
 *          in the stable `http.server.request.duration` histogram (`HTTP_SERVER_DURATION`: seconds, the advised
 *          bounds) with `http.request.method`, `http.route` (the route template) and `http.response.status_code`;
 *          a propagated error counts as 500, what the adapter's `answerFailure` answers it. The
 *          service-level objectives of `@stackra/infra-observability` read exactly this series. Every call carries
 *          its network client to `execute` (`client`, `resolveCallClient`: an edge-signed address once its HMAC
 *          verifies under the edge signing keys, else `HttpConfig.clientAddressHeader`, else the adapter's
 *          `remoteAddress`), which the action pipeline keys an anonymous caller's rate limits by (STA-3968).
 * Boundary: a guard or authentication failure is one generic answer, 401 or 403 with the code `request_refused`, saying
 *           nothing about which check failed; it never logs or echoes the body, the signature or the credential. A
 *           guard's `RateLimitedError` is answered 429 with its back-off headers. Any non-refusal error, and an
 *           authenticator outage, propagate, for the adapter's `answerFailure` (reported, 500 `internal`). A refusal of
 *           the call is mapped by `Enum.meta(ErrorKind, kind).httpStatus`. The call runs
 *           inside `holdCallerToken`, so its service-to-service calls forward the user's token only as ADR 0209's
 *           amendment allows (a first hop, or a second into an action that declares it), never past the call; a
 *           streamed call ends when its stream does. The scope step runs inside the call's refusal mapping, so an
 *           unresolved scope is the `scope_unresolved` envelope (403), and every caller, generated or hand-written,
 *           passes its `container`: there is no path through this function that skips the step. A successful answer
 *           of a call that resolved a scope names it in `Stackra-Scope` (`SCOPE_RESPONSE_HEADER`). The duration ends
 *           when the answer starts (a stream's body is not timed); recording never changes the answer and the path,
 *           query, body and actor are never attributes.
 *           The Workers target answers through it too (`answerWorkerCall`, ADR 0542): this package's modules it reaches
 *           read no `process` and import only `node:async_hooks` (the forwarded-token holder); the scope step reaches
 *           `@stackra/database` and `@stackra/scope/node`, which a Worker bundles under `nodejs_compat`.
 * Runtime: node
 * Governing contract: ADR 0237 (STA-2577 note: every generated adapter is raw); ADR 0437 (server-check order and the
 *                     signed body hash); ADR 0457 (request guards); ADR 0140 (error envelope); ADR 0098; ADR 0327
 *                     (amendment of 2026-12-05: the served call's scope); ADR 0308 (rule 16: the inbound webhook
 *                     route); STA-1955; STA-1467; ADR 0184 (decisions 1 and 3: the HTTP server histogram the
 *                     objectives read); ADR 0217 (amendment of 2026-12-09: anonymous callers are limited by
 *                     address, STA-3968).
 */
import { kindOf } from "@stackra/container";
import { ActorKind, actingScopeId, HTTP_SERVER_DURATION, mintPublicId } from "@stackra/contracts";
import type { Actor, Metrics } from "@stackra/contracts";
import { ErrorKind, isRefusal, RateLimitedError } from "@stackra/errors";

import { HttpConfig } from "#config/http.config";
import { EdgeSigningKeys } from "#contracts/ports/edge-signing-keys.port";
import { SCOPE_RESPONSE_HEADER } from "#server/constants/scope-response-header.constant";
import { VERIFIED_EDGE_SCOPE } from "#server/constants/verified-edge-scope.constant";
import { answerRefusal } from "#server/functions/answer-refusal.function";
import { coerceQueryInput } from "#server/functions/coerce-query-input.function";
import { correlationIdOf } from "#server/functions/correlation-id-of.function";
import { eventStreamResponse } from "#server/functions/event-stream-response.function";
import { holdCallerToken } from "#server/functions/hold-caller-token.function";
import { pathParamsOf } from "#server/functions/path-params-of.function";
import { readCappedBody } from "#server/functions/read-capped-body.function";
import { resolveCallClient } from "#server/functions/resolve-call-client.function";
import { servedCallOptions } from "#server/functions/served-call-options.function";
import type { GuardedCallOptions } from "#server/types/guarded-call-options.type";
import type { KeyCallOptions } from "#server/types/key-call-options.type";
import type { ServedCallClient } from "#server/types/served-call-client.type";
import type { ServedCallOptions } from "#server/types/served-call-options.type";
import type { VisitorIdentity } from "#server/types/visitor-identity.type";

/** The methods the HTTP semantic conventions name; any other is recorded as `_OTHER`. */
const KNOWN_METHODS: ReadonlySet<string> = new Set([
  "CONNECT",
  "DELETE",
  "GET",
  "HEAD",
  "OPTIONS",
  "PATCH",
  "POST",
  "PUT",
  "TRACE",
]);

/** Methods whose input is the body; every other method's input is the query string. */
const BODY_METHODS: ReadonlySet<string> = new Set(["POST", "PUT", "PATCH"]);

/** The one answer of a refused call: no detail on which check failed. */
function refused(status: 401 | 403): Response {
  return Response.json(
    {
      code: "request_refused",
      category: status === 401 ? "unauthenticated" : "forbidden",
      retryable: false,
    },
    { status },
  );
}

/**
 * The 408 of a body that did not arrive within the deadline: retryable, and the connection closes, so the rest of a
 * slow upload is not read.
 */
function bodyTimedOut(): Response {
  return Response.json(
    { code: "request_timeout", category: "unavailable", retryable: true },
    { status: 408, headers: { connection: "close" } },
  );
}

/** Reads `request`'s body under `max` bytes and within `timeoutMs` (no deadline when 0 or absent). */
async function readBody(
  request: Request,
  max: number,
  timeoutMs: number | undefined,
): Promise<Uint8Array | "too_large" | "timed_out"> {
  if (Number(request.headers.get("content-length") ?? 0) > max) return "too_large";
  if (timeoutMs === undefined || timeoutMs <= 0)
    return (await readCappedBody(request.body, max)) ?? "too_large";
  const deadline = new AbortController();
  const timer = setTimeout(() => {
    deadline.abort();
  }, timeoutMs);
  try {
    return (await readCappedBody(request.body, max, deadline.signal)) ?? "too_large";
  } catch (error) {
    if (deadline.signal.aborted) return "timed_out";
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

/** A 400 for a body that is not a JSON object. */
function invalidBody(): Response {
  return Response.json(
    { code: "invalid_body", category: "validation", retryable: false },
    { status: 400 },
  );
}

/** `response` naming the scope the call ran in (`Stackra-Scope`), or as it is when the call resolved none. */
function scoped(response: Response, path: string | undefined): Response {
  if (path === undefined) return response;
  // a raw answer may have immutable headers: copy it once
  const answer = new Response(response.body, response);
  answer.headers.set(SCOPE_RESPONSE_HEADER, path);
  return answer;
}

/** `response` carrying `visitor`'s token back, when it has one to carry. */
function carry(response: Response, visitor: VisitorIdentity | undefined): Response {
  if (visitor?.issue === undefined) return response;
  // A raw controller's answer may have immutable headers: copy it once.
  const answer = new Response(response.body, response);
  answer.headers.set(visitor.issue.header, visitor.issue.token);
  answer.headers.append("set-cookie", visitor.issue.cookie);
  return answer;
}

/**
 * The client `request` came from (`resolveCallClient`): the edge signing keys and the trusted proxy header come from
 * `options.container` when it binds them, and the peer address from the adapter.
 */
function clientOf(
  request: Request,
  options: GuardedCallOptions,
): Promise<ServedCallClient | undefined> {
  const { container } = options;
  return resolveCallClient(request, {
    remoteAddress: options.remoteAddress,
    trustedHeader: container.has(HttpConfig) ? container.get(HttpConfig).clientAddressHeader : "",
    keys: container.has(EdgeSigningKeys)
      ? () => container.get(EdgeSigningKeys).active()
      : undefined,
  });
}

/** Records one answered call of `options` in `metrics`, which took `seconds` and answered `status`. */
function record(
  metrics: Metrics,
  options: GuardedCallOptions,
  seconds: number,
  status: number,
): void {
  const method = options.request.method.toUpperCase();
  metrics.histogram(
    HTTP_SERVER_DURATION.name,
    seconds,
    {
      "http.request.method": KNOWN_METHODS.has(method) ? method : "_OTHER",
      "http.route": options.path,
      "http.response.status_code": status,
    },
    { unit: HTTP_SERVER_DURATION.unit, bounds: HTTP_SERVER_DURATION.bounds },
  );
}

/**
 * Answers one inbound call through the guards, the authenticator and the call itself, and records it in
 * `options.metrics` when given.
 *
 * @throws a non-refusal error or an authenticator outage (as a rejection), for the adapter's `answerFailure`.
 * @example
 * return serveGuardedCall({ request, path: "/orders/:orderId", maxBodyBytes, anonymous: false, guard, authenticate, execute, metrics });
 */
export async function serveGuardedCall(options: GuardedCallOptions): Promise<Response> {
  const { metrics } = options;
  if (metrics === undefined) return respond(options);
  const started = performance.now();
  // What the caller is answered when the call throws: only a non-refusal error or an authenticator outage still
  // propagates (a refusal, a rate limit included, is answered here), and the adapter's `answerFailure` answers it 500.
  let status = 500;
  try {
    const response = await respond(options);
    status = response.status;
    return response;
  } finally {
    record(metrics, options, (performance.now() - started) / 1000, status);
  }
}

/** The answer of one call, in the server-check order (ADR 0437). */
async function respond(options: GuardedCallOptions): Promise<Response> {
  const { request } = options;
  const method = request.method.toUpperCase();
  const bytes = await readBody(request, options.maxBodyBytes, options.bodyReadTimeoutMs);
  if (bytes === "timed_out") return bodyTimedOut();
  if (bytes === "too_large")
    return Response.json(
      { code: "payload_too_large", category: "validation", retryable: false },
      { status: 413 },
    );

  const init: RequestInit = { method, headers: request.headers };
  if (bytes.byteLength > 0 && method !== "GET" && method !== "HEAD")
    init.body = new Uint8Array(bytes);
  const guarded = new Request(request.url, init);
  try {
    await options.guard(guarded);
  } catch (error) {
    if (!isRefusal(error)) throw error;
    // a guard's rate limit is no secret: answer it with its back-off headers, so the client waits
    if (isRefusal(error, RateLimitedError))
      return answerRefusal(error, options.correlationId ?? correlationIdOf(guarded));
    return refused(error.kind === ErrorKind.Unauthenticated ? 401 : 403);
  }

  const authorization = guarded.headers.get("authorization");
  const onBehalfOf = guarded.headers.get("stackra-on-behalf-of");
  const origin = guarded.headers.get("origin");
  // `credentials: "ignore"`, stated by the adapter (an inbound webhook, whose `Authorization` is the provider's own) or
  // declared by the action: the credential is never verified or held, so no user token is forwarded either
  const ignored =
    options.credentials === "ignore" ||
    (options.action !== undefined && kindOf(options.action)?.options["credentials"] === "ignore");
  // Set by the edge guard above only for a verified signature; a raw tenant header never counts.
  const signedScope = VERIFIED_EDGE_SCOPE.get(guarded);
  let actor: Actor;
  let call: KeyCallOptions | undefined;
  let visitor: VisitorIdentity | undefined;
  if (!ignored && (authorization !== null || onBehalfOf !== null)) {
    try {
      ({ actor, call } = await options.authenticate({
        ...(authorization === null ? {} : { authorization }),
        ...(onBehalfOf === null ? {} : { onBehalfOf }),
        ...(origin === null ? {} : { origin }),
      }));
    } catch (error) {
      if (isRefusal(error) && error.kind === ErrorKind.Unauthenticated) return refused(401);
      throw error;
    }
    // The token's tenant wins; a signed host tenant that differs means the token was sent to another tenant's host.
    const tokenScope = actingScopeId(actor);
    if (signedScope !== undefined && tokenScope !== undefined && tokenScope !== signedScope)
      return refused(403);
  } else if (options.anonymous) {
    // One visitor across requests, so a record keyed to it (a guest cart) stays its own (STA-2025, 2026-11-09).
    visitor = await options.visitor?.(guarded);
    // A visitor's tenant is the host's, and only when the edge signed it (ADR 0437); unsigned, there is none.
    actor = {
      kind: ActorKind.Anonymous,
      id: visitor?.id ?? mintPublicId("anon"),
      ...(signedScope === undefined ? {} : { scopeId: signedScope }),
    };
  } else {
    return refused(401);
  }

  let input: unknown = {};
  if (options.raw !== true) {
    const url = new URL(guarded.url);
    let fields: Record<string, unknown> = {};
    if (BODY_METHODS.has(method)) {
      if (bytes.byteLength > 0) {
        try {
          const parsed: unknown = JSON.parse(new TextDecoder().decode(bytes));
          if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed))
            return carry(invalidBody(), visitor);
          fields = parsed as Record<string, unknown>;
        } catch {
          return carry(invalidBody(), visitor);
        }
      }
    } else {
      for (const name of new Set(url.searchParams.keys())) {
        const values = url.searchParams.getAll(name);
        fields[name] = values.length === 1 ? values[0] : values;
      }
    }
    // The path wins over the body, so a caller cannot name another record than the one it addressed.
    if (!BODY_METHODS.has(method)) fields = coerceQueryInput(fields, options.input);
    input = { ...fields, ...pathParamsOf(options.path, url.pathname) };
  }

  // Where the call came from: an edge-signed address once verified, the host's trusted proxy header, or the
  // transport's peer. The pipeline keys an anonymous caller's rate limits by it, never by a minted id (STA-3968).
  const client = await clientOf(guarded, options);
  let output: unknown;
  // The scope the call ran in, named on its answer (`Stackra-Scope`) so the client sees where it acted.
  let ranIn: string | undefined;
  try {
    // The one place a call's forwardable user token is held: for this call only, emptied when it ends (ADR 0209).
    output = await holdCallerToken(guarded.headers, actor, options.action, async () => {
      // An action's or a query's signed-in caller acts in its resolved scope (STA-3274); a raw controller reads its
      // own request and takes none.
      const served: ServedCallOptions | undefined =
        options.raw === true
          ? call
          : await servedCallOptions(options.container, actor, guarded, call);
      ranIn = served?.scope?.path;
      return options.execute(
        input,
        actor,
        guarded,
        client === undefined ? served : { ...served, client },
      );
    });
  } catch (error) {
    if (!isRefusal(error)) throw error;
    return carry(answerRefusal(error, options.correlationId ?? correlationIdOf(guarded)), visitor);
  }
  // a `stream: true` action answers its stream as server-sent events (holdCallerToken already wrapped its end)
  if (
    output instanceof ReadableStream &&
    options.action !== undefined &&
    kindOf(options.action)?.options["stream"] === true
  )
    return carry(scoped(eventStreamResponse(output), ranIn), visitor);
  return carry(
    scoped(output instanceof Response ? output : Response.json(output ?? null), ranIn),
    visitor,
  );
}
