/**
 * Stackra file contract:
 * Purpose: `emitEncoreHttp`, a service's HTTP adapter (`stackra-encore/<member>/http.ts`): `answerHttp(request,
 *          handle)`, which every generated raw endpoint answers through, and `answerCall(req, resp, call)`, the bridge
 *          of every action, query and controller endpoint: Node's request becomes a Fetch `Request` with a streamed
 *          body (`nodeBodyStream`, never `Readable.toWeb`, which crashes on Encore's raw request, STA-2794),
 *          `serveGuardedCall` (`@stackra/app/server`) reads it under `HttpConfig.maxBodyBytes` and within
 *          `HttpConfig.bodyReadTimeoutMs` (408 past it, so a slow upload never holds a load-shedding place, STA-1467),
 *          runs the guards over the exact bytes, authenticates through `CallAuthenticator` (unless the endpoint states
 *          `credentials: "ignore"`, an inbound webhook), hands it the socket's peer address (`remoteAddress`, the
 *          client's unless an edge-signed address or the host's trusted proxy header names it, STA-3968), resolves an
 *          action's or a query's signed-in
 *          caller's scope over the call's `container` (STA-3274) and runs the call, and the answer is written
 *          to the `ServerResponse` (STA-2577), its body piped as it is produced, so a server-sent-events answer streams. It answers an `OPTIONS` preflight with 204
 *          and `corsHeaders(request, CorsConfig)`, and adds the same CORS headers to every other answer, with
 *          `Cache-Control: private, no-store` where `apiCacheControl` forces it (ADR 0325 rule 22), inside
 *          `app.handlers.run` so a drain waits for it, with the request's `signal`, so a call still waiting for a
 *          load-shedding place leaves the queue when the client goes away. A call `app.handlers.run` turns away before
 *          it starts (the instance sheds load, or it drains) is answered by `app.handlers.shed`: 503 with its
 *          envelope and the request's `correlationId`, `Retry-After` and the CORS headers (STA-1467). Whatever
 *          `handle` throws, and any other failure around the run, is answered by `answerFailure`
 *          (`@stackra/app/server`) instead of reaching Encore: a refusal with its kind's status and ADR 0140 envelope
 *          (a `RateLimitedError` with `rateLimitHeaders`), anything else reported once to `app.reporter` (Sentry in
 *          production) and answered 500 with the `internal` envelope. Every error answer carries one `correlationId`
 *          per request (`correlationIdOf`: the edge's request id, the `traceparent`, else Encore's trace id), which
 *          `answerCall` hands `serveGuardedCall` and the report carries. `answerCall` also
 *          hands `serveGuardedCall` the bound `Metrics` (when the container binds one), so every call is recorded in
 *          the `http.server.request.duration` histogram the objectives read. In typed mode
 *          (`encore.endpoints.mode: Typed`, STA-2934) it also writes `answerTyped(call)`,
 *          the bridge of every typed action and query endpoint: the request Encore received (`currentRequest()`: method,
 *          path and query, headers; a `Cookie` split by Encore is joined back with `; `) becomes a body-less Fetch
 *          `Request`, the actor is the app's auth data (`getAuthData()` of `~encore/auth`) through the configured
 *          `actor` function (or its own `actor` field), the path parameters win over the parsed input, and
 *          `serveTypedCall` runs the guards, the scope step over the call's `container` and the call inside
 *          `app.handlers.run`; a refusal is thrown as Encore's `APIError` with the envelope as its details.
 * Boundary: pure; written only for a service that declares `@stackra/app` (the wiring then binds `CorsConfig` as
 *           `app.cors`). The adapter never decides an origin itself: `corsHeaders` echoes only an allowed one and
 *           `OriginGuard` refuses the request. `Vary: Origin` is appended to what the handler set, never replacing it.
 *           No raw-endpoint error reaches Encore's own 500 (no code, no correlation id, its message in
 *           `internal_message`); an answer to a run that failed for any reason but load shedding or a drain has no
 *           CORS headers, since no request container was made.
 *           `answerTyped` never reads a credential header: the app's auth handler verified the caller before it runs,
 *           and only its auth data names the actor and its tenant.
 * Runtime: isomorphic
 * Governing contract: ADR 0237 (STA-2577 note: every generated adapter is raw); ADR 0437 (server-check order); ADR 0325 (rule 22: the gateway marks signed-in answers); ADR 0295
 *                     (decision 8: the adapters reach the member through `handlers`); ADR 0091 and 0124 (Encore is
 *                     generated); STA-1374 (stackra-216); STA-1385; ADR 0217 (decision 2: the `RateLimit-*` headers
 *                     are sent), STA-1477; STA-2794; ADR 0237 (STA-2934 note: typed endpoints behind the app's auth
 *                     handler); ADR 0098 (the actor from the credential); ADR 0327 (decision 7 and its amendment
 *                     of 2026-12-05: the served call's scope, STA-3274); ADR 0140 (decisions 1 to 4: the envelope on
 *                     every error answer); ADR 0232 (decision 8: report what was not handled, once); STA-2048; STA-1467
 *                     (load shedding answers 503); ADR 0184 (decisions 1 and 3: the HTTP server
 *                     histogram), STA-2854; ADR 0217 (amendment of 2026-12-09: anonymous callers are limited by
 *                     address, STA-3968).
 */
import { ENCORE_APP_IMPORT } from "#core/constants/encore-app-import.constant";
import { encoreTypedBridge } from "#core/functions/encore-typed-bridge.function";
import { encoreSetupImports } from "#core/functions/encore-setup-imports.function";
import { encoreServiceFolder } from "#core/functions/encore-service-folder.function";
import { generatedHeader } from "#core/functions/generated-header.function";
import type { GeneratedFile } from "#core/types/generated-file.type";
import type { MemberIR } from "#core/types/member-ir.type";

/** The `currentRequest` import every adapter carries; the typed bridge lists it too, so it is written once. */
const CURRENT_REQUEST_IMPORT = 'import { currentRequest } from "encore.dev";';

/**
 * The HTTP adapter of a service, or undefined when it does not run `@stackra/app`.
 *
 * @example
 * emitEncoreHttp(ir)?.path; // "stackra-encore/billing/http.ts"
 */
export function emitEncoreHttp(ir: MemberIR): GeneratedFile | undefined {
  if (ir.layout !== "service") return undefined;
  const declares = (name: string): boolean =>
    (ir.packages ?? []).includes(name) ||
    ir.dependencies.some((dependency) => dependency.package === name);
  if (!declares("@stackra/app")) return undefined;
  // Typed mode adds `answerTyped`, the bridge of the typed endpoints, and the imports only it uses (STA-2934).
  const typed = ir.encoreEndpoints?.mode === "typed" ? encoreTypedBridge(ir) : undefined;
  const header = generatedHeader({
    from: "the service layout and its @stackra/app dependency",
    purpose:
      `the HTTP adapter of ${ir.package}: CORS preflights answered with 204, CORS headers on every answer, ` +
      "signed-in answers private, no-store, and every error answered with the ADR 0140 envelope and a correlation id.",
    boundary:
      "every raw endpoint answers through `answerHttp`; the headers come from `corsHeaders` over the bound " +
      "`CorsConfig` (`app.cors`) and `apiCacheControl`, and the error answers from `answerFailure` (an unexpected " +
      "error reported to `app.reporter`), never from this file.",
    runtime: "node",
  });
  return {
    path: `${encoreServiceFolder(ir.member)}/http.ts`,
    content: [
      header,
      ...encoreSetupImports(ir),
      'import { Readable } from "node:stream";',
      'import type { IncomingMessage, ServerResponse } from "node:http";',
      "",
      "import {",
      "  answerFailure,",
      "  apiCacheControl,",
      "  CallAuthenticator,",
      "  CorsConfig,",
      "  corsHeaders,",
      "  correlationIdOf,",
      "  HttpConfig,",
      "  nodeBodyStream,",
      "  type ServedCallOptions,",
      "  serveGuardedCall,",
      ...(typed === undefined ? [] : ["  serveTypedCall,"]),
      "  VisitorConfig,",
      "  VisitorIdentityService,",
      '} from "@stackra/app/server";',
      'import type { AnyClass, Container } from "@stackra/container";',
      'import { type Actor, Metrics } from "@stackra/contracts";',
      CURRENT_REQUEST_IMPORT,
      // `currentRequest` is imported above for every adapter (the correlation id), so the typed bridge's copy is dropped.
      ...(typed?.imports ?? []).filter((line) => line !== CURRENT_REQUEST_IMPORT),
      "",
      ENCORE_APP_IMPORT,
      "",
      "/**",
      " * Answers one request: an `OPTIONS` preflight with 204 and the CORS headers, any other with `handle`'s answer and",
      " * the CORS headers; `private, no-store` when the request is signed in or the answer sets a cookie (ADR 0325 r22).",
      " * Nothing it is handed throws past it: a refusal answers its kind's status and envelope, anything else is reported",
      " * to `app.reporter` and answered 500 `internal`, each with the request's one `correlationId` (ADR 0140). A call",
      " * the app turns away before it starts (overloaded or draining) is answered 503 by `app.handlers.shed`; one whose",
      " * request aborts while it waits for a place leaves the queue at once.",
      " */",
      "export async function answerHttp(",
      "  request: Request,",
      "  handle: (request: Request, container: Container, correlationId: string) => Promise<Response>,",
      "): Promise<Response> {",
      "  const correlationId = correlationIdOf(request, currentRequest()?.trace?.traceId);",
      "  try {",
      "    return await app.handlers.run(async (container) => {",
      "      const cors = corsHeaders(request, container.get(CorsConfig));",
      '      if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });',
      "      let answered: Response;",
      "      try {",
      "        answered = await handle(request, container, correlationId);",
      "      } catch (error) {",
      "        answered = answerFailure(error, { correlationId, reporter: app.reporter });",
      "      }",
      "      // A fetched answer's headers are immutable: copy it once.",
      "      const response = new Response(answered.body, answered);",
      "      for (const [name, value] of cors)",
      '        if (name === "vary") response.headers.append(name, value);',
      "        else response.headers.set(name, value);",
      "      const cacheControl = apiCacheControl(request, response);",
      '      if (cacheControl !== undefined) response.headers.set("cache-control", cacheControl);',
      "      return response;",
      "    }, { signal: request.signal });",
      "  } catch (error) {",
      "    // The run was turned away (overloaded or draining): 503 with the CORS headers, from `shed` (STA-1467).",
      "    try {",
      "      return await app.handlers.shed(request, error, correlationId);",
      "    } catch (unshed) {",
      "      // The client went away while the call waited for a place: not a fault, and no one reads the answer.",
      "      if (request.signal.aborted) return new Response(null, { status: 503 });",
      "      // The run failed around the call: no request container, so no CORS headers.",
      "      return answerFailure(unshed, { correlationId, reporter: app.reporter });",
      "    }",
      "  }",
      "}",
      "",
      "/**",
      " * What an endpoint states: its route, whether anonymous callers may reach it, its action, whether it is raw, whether",
      ' * it reads no credential (`credentials: "ignore"`, an inbound webhook), and the call it runs.',
      " */",
      "interface Call {",
      "  path: string;",
      "  anonymous: boolean;",
      "  action?: AnyClass;",
      "  input?: AnyClass;",
      "  raw?: boolean;",
      '  credentials?: "ignore";',
      "  execute: (",
      "    container: Container,",
      "    input: unknown,",
      "    actor: Actor,",
      "    request: Request,",
      "    call: ServedCallOptions | undefined,",
      "  ) => Promise<unknown>;",
      "}",
      "",
      "/**",
      " * Answers one Encore raw request through `serveGuardedCall`: the body is read once under the cap, every request",
      " * guard runs over its exact bytes, then the caller is authenticated and the call runs (STA-2577).",
      " */",
      "export async function answerCall(req: IncomingMessage, resp: ServerResponse, call: Call): Promise<void> {",
      "  const headers = new Headers();",
      "  for (const [name, value] of Object.entries(req.headers))",
      '    if (value !== undefined) headers.set(name, Array.isArray(value) ? value.join(", ") : value);',
      '  const method = req.method ?? "GET";',
      "  // A client that goes away before the answer aborts the request, so a call still waiting for a load-shedding",
      "  // place leaves the queue instead of holding it (STA-1467).",
      "  const gone = new AbortController();",
      '  resp.once("close", () => {',
      '    if (!resp.writableFinished) gone.abort(new Error("the client closed the connection"));',
      "  });",
      '  const request = new Request(new URL(req.url ?? "/", "http://encore"), {',
      "    method,",
      "    headers,",
      "    signal: gone.signal,",
      "    // Never `Readable.toWeb(req)`: its end-of-stream cleanup calls `req.req.removeListener`, and Encore's raw request",
      "    // keeps its native request, no emitter, in `req` (STA-2794).",
      '    ...(method === "GET" || method === "HEAD" ? {} : { body: nodeBodyStream(req), duplex: "half" }),',
      "  } as RequestInit);",
      "  const response = await answerHttp(request, (incoming, container, correlationId) =>",
      "    serveGuardedCall({",
      "      request: incoming,",
      "      correlationId,",
      "      path: call.path,",
      "      anonymous: call.anonymous,",
      "      action: call.action,",
      "      input: call.input,",
      "      raw: call.raw === true,",
      "      credentials: call.credentials,",
      "      maxBodyBytes: container.get(HttpConfig).maxBodyBytes,",
      "      bodyReadTimeoutMs: container.get(HttpConfig).bodyReadTimeoutMs,",
      "      guard: (guarded) => app.handlers.guard(guarded, container),",
      "      authenticate: (credentials) => new CallAuthenticator(container).authenticate(credentials),",
      "      visitor: (guarded) => new VisitorIdentityService(container.get(VisitorConfig)).resolve(guarded),",
      "      // The socket's peer: the client's address unless a verified edge signature or the host's trusted proxy",
      "      // header names it (`HttpConfig.clientAddressHeader`); anonymous rate limits key by it (STA-3968).",
      "      remoteAddress: req.socket?.remoteAddress,",
      "      // serveGuardedCall resolves an action's or a query's signed-in caller's scope over this container (STA-3274).",
      "      container,",
      "      execute: (input, actor, guarded, options) => call.execute(container, input, actor, guarded, options),",
      "      metrics: container.has(Metrics) ? container.get(Metrics) : undefined,",
      "    }),",
      "  );",
      "  for (const [name, value] of response.headers)",
      '    if (name !== "set-cookie") resp.setHeader(name, value);',
      "  const cookies = response.headers.getSetCookie();",
      '  if (cookies.length > 0) resp.setHeader("set-cookie", cookies);',
      "  resp.writeHead(response.status);",
      "  // Streamed, not buffered: an event stream (a room member's fallback) never ends on its own.",
      "  if (response.body === null) resp.end();",
      "  else Readable.fromWeb(response.body as never).pipe(resp);",
      "}",
      "",
      ...(typed?.body ?? []),
    ].join("\n"),
  };
}
