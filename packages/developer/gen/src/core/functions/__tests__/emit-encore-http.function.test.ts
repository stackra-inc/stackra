/**
 * Stackra file contract:
 * Purpose: unit tests of `emitEncoreHttp`: a service that declares @stackra/app gets `stackra-encore/<member>/http.ts`,
 *          whose `answerHttp` runs through `app.handlers.run`, answers `OPTIONS` with 204 and `corsHeaders` over the
 *          bound `CorsConfig`, and adds those headers to every other answer (`Vary` appended) with `apiCacheControl`'s
 *          `private, no-store` (ADR 0325 rule 22); everything `handle` throws, and a refused run, is answered by
 *          `answerFailure` with `app.reporter` and the request's one correlation id (`correlationIdOf` over Encore's
 *          trace id), which `answerCall` hands `serveGuardedCall`, so no error reaches Encore's own 500 (STA-2048);
 *          the adapter no longer needs @stackra/errors; a call `run` turns away (overloaded or draining) is answered
 *          by `app.handlers.shed` with the correlation id, and `run` gets the request's signal (STA-1467); the request
 *          body is `nodeBodyStream(req)`, never `Readable.toWeb` (STA-2794); both bridges hand the serve function the
 *          call's container, whose scope step resolves the served options, and pass those options on (STA-3274); an
 *          endpoint's `credentials: "ignore"` reaches `serveGuardedCall` (STA-1955); every call is recorded in the
 *          bound `Metrics` (the HTTP server histogram, STA-2854); a typed service imports `currentRequest` once; a
 *          service without @stackra/app, a package and an app get none.
 * Boundary: test only; asserts on the generated source text of the IR fixtures.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0437; ADR 0295 (decision 8); ADR 0325 (rule 22); STA-1385;
 *                     STA-1448; STA-2794; STA-3274; ADR 0140; STA-2048; STA-1467.
 */
import { describe, expect, it } from "@stackra/testing";

import { emitEncoreHttp } from "#core/functions/emit-encore-http.function";
import { BILLING_IR } from "#core/__tests__/fixtures/billing-ir.fixture";
import { COMMERCE_IR } from "#core/__tests__/fixtures/commerce-ir.fixture";

/** The entry import of a generated stackra-encore/<service>/ file; a constant so validate does not read it as this test's own import. */
const GENERATED_ENTRY = "../../.stackra/entry/server";

describe(emitEncoreHttp, () => {
  it("writes the CORS adapter of a service that runs @stackra/app", () => {
    const file = emitEncoreHttp(BILLING_IR);
    expect(file?.path).toBe("stackra-encore/billing/http.ts");
    const content = file?.content ?? "";
    for (const line of [
      "  corsHeaders,",
      `import { app } from "${GENERATED_ENTRY}";`,
      "    return await app.handlers.run(async (container) => {",
      "      const cors = corsHeaders(request, container.get(CorsConfig));",
      '      if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });',
      '        if (name === "vary") response.headers.append(name, value);',
      "      const cacheControl = apiCacheControl(request, response);",
      '      if (cacheControl !== undefined) response.headers.set("cache-control", cacheControl);',
      '      response.headers.set("x-request-id", correlationId);',
    ])
      expect(content).toContain(line);
  });

  it("bridges a raw request through serveGuardedCall: capped body, guards, CallAuthenticator, the signed visitor, written back (STA-2577)", () => {
    const content = emitEncoreHttp(BILLING_IR)?.content ?? "";
    for (const line of [
      "export async function answerCall(req: IncomingMessage, resp: ServerResponse, call: Call): Promise<void> {",
      "  nodeBodyStream,",
      '    ...(method === "GET" || method === "HEAD" ? {} : { body: nodeBodyStream(req), duplex: "half" }),',
      "      maxBodyBytes: container.get(HttpConfig).maxBodyBytes,",
      "      guard: (guarded) => app.handlers.guard(guarded, container),",
      "      authenticate: (credentials) => new CallAuthenticator(container).authenticate(credentials),",
      "      visitor: (guarded) => new VisitorIdentityService(container.get(VisitorConfig)).resolve(guarded),",
      'import { type Actor, Metrics } from "@stackra/contracts";',
      "      metrics: container.has(Metrics) ? container.get(Metrics) : undefined,",
      "  action?: AnyClass;",
      "      action: call.action,",
      '  credentials?: "ignore";',
      "      credentials: call.credentials,",
      "  if (response.body === null) resp.end();",
      "  else Readable.fromWeb(response.body as never).pipe(resp);",
      "  const response = await answerHttp(request, (incoming, container, correlationId) =>",
      "      correlationId,",
    ])
      expect(content).toContain(line);
    // Readable.toWeb crashes on Encore's RawRequest at the end of every body (STA-2794).
    expect(content).not.toContain("body: Readable.toWeb(req)");
  });

  it("hands serveGuardedCall the container its scope step resolves over, and the served options to the call (STA-3274)", () => {
    const content = emitEncoreHttp(BILLING_IR)?.content ?? "";
    for (const line of [
      "  type ServedCallOptions,",
      "    call: ServedCallOptions | undefined,",
      "      container,",
      "      execute: (input, actor, guarded, options, callId) =>",
      "        call.execute(container, input, actor, guarded, options, callId),",
      "    callId: string,",
    ])
      expect(content).toContain(line);
    // the scope step lives in serveGuardedCall, the one path, so the adapter never resolves a scope itself
    expect(content).not.toContain("servedCallOptions(");
    expect(content).not.toContain("KeyCallOptions");
  });

  it("answers every error with answerFailure and the request's correlation id, never Encore's 500 (STA-2048)", () => {
    const content = emitEncoreHttp(BILLING_IR)?.content ?? "";
    for (const line of [
      'import { currentRequest } from "encore.dev";',
      "  answerFailure,",
      "  correlationIdOf,",
      "  const correlationId = correlationIdOf(request, currentRequest()?.trace?.traceId);",
      "        answered = await handle(request, container, correlationId);",
      "        answered = answerFailure(error, { correlationId, reporter: app.reporter });",
      "      return answerFailure(unshed, { correlationId, reporter: app.reporter });",
    ])
      expect(content).toContain(line);
    // Both catches answer (the outer one after `shed` declines); nothing is rethrown to Encore.
    expect(content).not.toMatch(/throw error/);
    expect(content.match(/answerFailure\((error|unshed)/g)).toHaveLength(2);
  });

  it("writes the same error answers whether or not the service declares @stackra/errors", () => {
    const bare = emitEncoreHttp({
      ...BILLING_IR,
      packages: (BILLING_IR.packages ?? []).filter((name) => name !== "@stackra/errors"),
      dependencies: BILLING_IR.dependencies.filter(
        (dependency) => dependency.package !== "@stackra/errors",
      ),
    })?.content;
    expect(bare).not.toContain('from "@stackra/errors"');
    expect(bare).toBe(emitEncoreHttp(BILLING_IR)?.content);
  });

  it("answers a call the app sheds or turns away while draining through app.handlers.shed (STA-1467)", () => {
    const content = emitEncoreHttp(BILLING_IR)?.content ?? "";
    for (const line of [
      "    }, { signal: request.signal });",
      "      return await app.handlers.shed(request, error, correlationId);",
      "      if (request.signal.aborted) return new Response(null, { status: 503 });",
    ])
      expect(content).toContain(line);
  });

  it("passes the request's abort signal, aborted when the client goes away, to the bulkhead (STA-1467)", () => {
    const content = emitEncoreHttp(BILLING_IR)?.content ?? "";
    for (const line of [
      "  const gone = new AbortController();",
      '  resp.once("close", () => {',
      '    if (!resp.writableFinished) gone.abort(new Error("the client closed the connection"));',
      "    signal: gone.signal,",
      "    }, { signal: request.signal });",
    ])
      expect(content).toContain(line);
  });

  it("bounds the body read by HttpConfig.bodyReadTimeoutMs, so a slow upload never holds a shed place (STA-1467)", () => {
    const content = emitEncoreHttp(BILLING_IR)?.content ?? "";
    expect(content).toContain(
      "      bodyReadTimeoutMs: container.get(HttpConfig).bodyReadTimeoutMs,",
    );
  });

  it("writes none without @stackra/app or outside a service", () => {
    expect(emitEncoreHttp(COMMERCE_IR)).toBeUndefined();
    expect(emitEncoreHttp({ ...BILLING_IR, layout: "package" })).toBeUndefined();
    expect(emitEncoreHttp({ ...BILLING_IR, layout: "app" })).toBeUndefined();
  });
});

describe("emitEncoreHttp in typed mode (STA-2934)", () => {
  const actor = { from: "#node/functions/actor-of-auth-data.function", name: "actorOfAuthData" };
  const content =
    emitEncoreHttp({ ...BILLING_IR, encoreEndpoints: { mode: "typed", actor } })?.content ?? "";

  it("adds answerTyped: the request Encore received, the actor from the app's verified auth data, serveTypedCall", () => {
    for (const line of [
      'import { currentRequest } from "encore.dev";',
      'import { APIError, type ErrCode } from "encore.dev/api";',
      'import { getAuthData } from "~encore/auth";',
      'import { actorOfAuthData as hostActorOf } from "#node/functions/actor-of-auth-data.function";',
      "  serveTypedCall,",
      "export async function answerTyped<Output>(call: TypedCall): Promise<Output> {",
      '  if (meta?.type !== "api-call") throw new Error("answerTyped runs only inside an Encore API call");',
      '    headers.set(name, Array.isArray(value) ? value.join(name.toLowerCase() === "cookie" ? "; " : ", ") : value);',
      "  const auth = getAuthData();",
      "  const actor = auth === null || auth === undefined ? undefined : hostActorOf(auth);",
      "  const input = { ...(call.input as Record<string, unknown>), ...meta.pathParams };",
      "      guard: (guarded) => app.handlers.guard(guarded, container),",
      // STA-3952: every problem names the call's id, an unexpected error is reported once and answered `internal`,
      // and the problem details ride in the APIError's details.
      "      correlationId: callId,",
      "      reporter: app.reporter,",
      "  throw new APIError(answer.code as ErrCode, answer.envelope.code, undefined, { ...answer.envelope });",
    ])
      expect(content).toContain(line);
    // the raw adapter already imports `currentRequest` for its correlation id, so it is written once (STA-2048)
    expect(content.match(/import \{ currentRequest \} from "encore\.dev";/g)).toHaveLength(1);
  });

  it("hands serveTypedCall the container and passes its served options to the typed call (STA-3274)", () => {
    expect(content).toContain(
      "    call: ServedCallOptions | undefined,\n    callId: string,\n  ) => Promise<unknown>;",
    );
    expect(content).toContain("  const callId = correlationIdOf(request, meta.trace?.traceId);");
    expect(content).toContain(
      "      container,\n      execute: (verified, served) => call.execute(container, input, verified, request, served, callId),",
    );
    expect(content).not.toContain("servedCallOptions(");
  });

  it("answers a typed output with serveTypedCall's Cache-Control in its header field (ADR 0325 r22)", () => {
    expect(content).toContain(
      "  if (answer.ok) return { ...(answer.output as object | undefined), cacheControl: answer.cacheControl } as Output;",
    );
    expect(content).not.toContain("return answer.output as Output;");
  });

  it("hands serveTypedCall the auth data, and the host's key fields when declared, so an API key is refused", () => {
    expect(content).toContain("      authData: auth,\n      anonymous: call.anonymous,");
    expect(content).not.toContain("keyFields");
    const declared =
      emitEncoreHttp({
        ...BILLING_IR,
        encoreEndpoints: {
          mode: "typed",
          actor: { ...actor, keyFields: ["apiKeyId", "scopeSet"] },
        },
      })?.content ?? "";
    expect(declared).toContain(
      '      authData: auth,\n      keyFields: ["apiKeyId","scopeSet"],\n      anonymous: call.anonymous,',
    );
    const bare =
      emitEncoreHttp({ ...BILLING_IR, encoreEndpoints: { mode: "typed" } })?.content ?? "";
    expect(bare).toContain("      authData: auth,");
  });

  it("never reads a credential or tenant header in answerTyped: only the auth data names the actor", () => {
    const typed = content.slice(content.indexOf("export async function answerTyped"));
    expect(typed).not.toMatch(/authorization|tenant|CallAuthenticator|authenticate/i);
  });

  it("reads the auth data's own actor when no actor function is configured, and keeps the raw bridge", () => {
    const bare =
      emitEncoreHttp({ ...BILLING_IR, encoreEndpoints: { mode: "typed" } })?.content ?? "";
    expect(bare).toContain(
      "  const actor = auth === null || auth === undefined ? undefined : auth.actor;",
    );
    expect(bare).not.toContain("hostActorOf");
    expect(bare).toContain("export async function answerCall(");
  });

  it("imports the configured function under its own name when it is already hostActorOf", () => {
    const named = emitEncoreHttp({
      ...BILLING_IR,
      encoreEndpoints: { mode: "typed", actor: { from: "@acme/auth", name: "hostActorOf" } },
    })?.content;
    expect(named).toContain('import { hostActorOf } from "@acme/auth";');
  });

  it("writes nothing typed in raw mode", () => {
    const raw = emitEncoreHttp({ ...BILLING_IR, encoreEndpoints: { mode: "raw" } })?.content;
    expect(raw).toBe(emitEncoreHttp(BILLING_IR)?.content);
    expect(raw).not.toContain("answerTyped");
    expect(raw).not.toContain("~encore/auth");
  });
});
