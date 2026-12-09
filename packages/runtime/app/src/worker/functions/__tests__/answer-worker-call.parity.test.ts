/**
 * Stackra file contract:
 * Purpose: the parity test of the Workers target (ADR 0542 decision 1): the same rows, the same wiring and the same
 *          requests answered by the engine target's adapter path (server `createApp`'s `handlers.run` and
 *          `handlers.guard` around `serveGuardedCall`, exactly as gen's `stackra-encore/<member>/http.ts` writes it, minus
 *          Node's request and response conversion) and by `createWorkerService` (`matchWorkerRoute`, `answerWorkerCall`)
 *          give equal status, body and headers for: no token on a signed-in call (401), a token for tenant A sent to
 *          tenant B's signed host (403), a body that is not a JSON object (400 `invalid_body`), a body over the cap
 *          (413), a guard's rate limit (429), tenant B reading tenant A's note (404 `not_found`), an idempotent replay
 *          (the first answer again), and a success (200, `private, no-store`).
 * Boundary: test only. The tokens are real RS256 tokens over a throwaway key (`signed-tokens.fixture`), verified by the
 *           real `CallAuthenticator`; the call bodies are fakes shared by both paths, so the test pins the transport,
 *           not the action pipeline (which both paths run unchanged). Every request carries the edge request id, so
 *           both paths answer the same correlation id.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (decision 1: parity); ADR 0437; ADR 0140; ADR 0237
 *                     (STA-2577 note); security-tenancy-isolation-test (tenant B never reaches tenant A).
 */
import { Module } from "@stackra/container";
import type { Wiring } from "@stackra/container";
import { Realm } from "@stackra/contracts";
import type { Actor, ScopeRef } from "@stackra/contracts";
import { NotFoundError, RateLimitedError } from "@stackra/errors";
import { afterEach, describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { BearerConfig } from "#config/bearer.config";
import { CorsConfig } from "#config/cors.config";
import { HttpConfig } from "#config/http.config";
import { VisitorConfig } from "#config/visitor.config";
import { EdgeHeader } from "#contracts/enums/edge-header.enum";
import { JsonWebKeys } from "#contracts/ports/json-web-keys.port";
import { RequestGuard } from "#server/bases/request-guard.base";
import { PLATFORM_ENVIRONMENT_HOST } from "#server/constants/platform-environment-host.constant";
import { VERIFIED_EDGE_SCOPE } from "#server/constants/verified-edge-scope.constant";
import {
  AUDIENCE,
  ISSUER,
  IssuerKeys,
  userToken,
} from "#server/__tests__/fixtures/signed-tokens.fixture";
import { answerFailure } from "#server/functions/answer-failure.function";
import { apiCacheControl } from "#server/functions/api-cache-control.function";
import { correlationIdOf } from "#server/functions/correlation-id-of.function";
import { apiSecurityHeaders } from "#server/functions/api-security-headers.function";
import { corsHeaders } from "#server/functions/cors-headers.function";
import { createApp } from "#server/functions/create-app.function";
import { serveGuardedCall } from "#server/functions/serve-guarded-call.function";
import { CallAuthenticator } from "#server/services/call-authenticator.service";
import { VisitorIdentityService } from "#server/services/visitor-identity.service";
import type { ServerApp } from "#server/types/server-app.type";
import { createWorkerService } from "#worker/functions/create-worker-service.function";
import { matchWorkerRoute } from "#worker/functions/match-worker-route.function";
import type { WorkerRoute } from "#worker/types/worker-route.type";

/** Tenant A's and tenant B's scopes. */
const ACME: ScopeRef = { id: "scp_01j9z3k4m5n6p7q8r9s0t1v2wa", path: "platform.acme" };
const GLOBEX: ScopeRef = { id: "scp_01j9z3k4m5n6p7q8r9s0t1v2wb", path: "platform.globex" };

/** The edge-signed host scope a request names (`x-test-signed-scope`), as `EdgeHeaderGuard` records a verified one. */
class SignedScopeGuard extends RequestGuard {
  check(request: Request): void {
    const scope = request.headers.get("x-test-signed-scope");
    if (scope !== null) VERIFIED_EDGE_SCOPE.set(request, scope as never);
  }
}

/** A guard that rate-limits a request carrying `x-test-flood`. */
class FloodGuard extends RequestGuard {
  check(request: Request): void {
    if (request.headers.has("x-test-flood"))
      throw RateLimitedError.create({ retryAfterMs: 1500, limit: 5, remaining: 0 });
  }
}

class NotesModule extends Module({}) {}

/** The wiring both targets boot. */
const WIRING: Wiring = {
  member: "notes",
  root: NotesModule,
  modules: { notes: { exports: [], dependsOn: [], type: NotesModule } },
  bindings: [
    { module: "notes", kind: "service", provide: SignedScopeGuard },
    { module: "notes", kind: "service", provide: FloodGuard },
  ],
  config: [
    { key: "app.bearer", provide: BearerConfig },
    { key: "app.cors", provide: CorsConfig },
    { key: "app.http", provide: HttpConfig },
    { key: "app.visitor", provide: VisitorConfig },
  ],
  drivers: [
    {
      port: JsonWebKeys,
      key: "app.JsonWebKeys",
      candidates: { memory: () => Promise.resolve(IssuerKeys) },
    },
  ],
};

/** The call bodies both paths share: a tenant's notes and an idempotent create, reset per path. */
function routesOf(): WorkerRoute[] {
  const notes = new Map<string, { readonly id: string; readonly scopeId: string }>([
    ["note_a", { id: "note_a", scopeId: ACME.id }],
  ]);
  const replays = new Map<string, unknown>();
  let created = 0;
  return [
    {
      method: "GET",
      path: "/notes/:noteId",
      anonymous: false,
      execute: (_container, input, actor: Actor) => {
        const note = notes.get((input as { noteId: string }).noteId);
        // Tenant B never learns tenant A's note exists: the same not_found as a missing one.
        if (note === undefined || note.scopeId !== actor.scopeId) throw NotFoundError.create();
        return Promise.resolve(note);
      },
    },
    {
      method: "POST",
      path: "/notes",
      anonymous: false,
      execute: (_container, input, _actor, request) => {
        const key = request.headers.get("idempotency-key");
        if (key !== null && replays.has(key)) return Promise.resolve(replays.get(key));
        created += 1;
        const answer = { id: `note_${created}`, title: (input as { title?: unknown }).title };
        if (key !== null) replays.set(key, answer);
        return Promise.resolve(answer);
      },
    },
  ];
}

/** The engine target's answer of `request`: gen's `answerHttp` and `answerCall`, past Node's request conversion. */
async function engineAnswer(
  app: ServerApp,
  routes: readonly WorkerRoute[],
  request: Request,
): Promise<Response> {
  const call = matchWorkerRoute(routes, request.method, new URL(request.url).pathname)?.route;
  if (call === undefined)
    throw new Error(`no engine endpoint serves ${request.method} ${request.url}`);
  const correlationId = correlationIdOf(request, undefined);
  try {
    return await app.handlers.run(async (container) => {
      const cors = corsHeaders(request, container.get(CorsConfig));
      if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
      let answered: Response;
      try {
        answered = await serveGuardedCall({
          request,
          correlationId,
          path: call.path,
          anonymous: call.anonymous,
          action: call.action,
          input: call.input,
          raw: call.raw === true,
          maxBodyBytes: container.get(HttpConfig).maxBodyBytes,
          guard: (guarded) => app.handlers.guard(guarded, container),
          authenticate: (credentials) => new CallAuthenticator(container).authenticate(credentials),
          visitor: (guarded) =>
            new VisitorIdentityService(container.get(VisitorConfig)).resolve(guarded),
          container,
          execute: (input, actor, guarded, options) =>
            call.execute(container, input, actor, guarded, options),
        });
      } catch (error) {
        answered = answerFailure(error, { correlationId, reporter: app.reporter });
      }
      const response = new Response(answered.body, answered);
      for (const [name, value] of cors)
        if (name === "vary") response.headers.append(name, value);
        else response.headers.set(name, value);
      const cacheControl = apiCacheControl(request, response);
      if (cacheControl !== undefined) response.headers.set("cache-control", cacheControl);
      for (const [name, value] of apiSecurityHeaders()) response.headers.set(name, value);
      return response;
    });
  } catch (error) {
    return answerFailure(error, { correlationId, reporter: app.reporter });
  }
}

/** What a comparison reads of an answer. */
interface Answer {
  readonly status: number;
  readonly body: unknown;
  readonly headers: Readonly<Record<string, string>>;
}

/** The status, the parsed body and the headers of `response`. */
async function read(response: Response): Promise<Answer> {
  const text = await response.text();
  return {
    status: response.status,
    body: text === "" ? null : (JSON.parse(text) as unknown),
    headers: Object.fromEntries(response.headers),
  };
}

let next = 0;

/** One case: a request factory (each path gets a fresh request), sent in order with the others. */
type Case = () => Promise<Request>;

/** A request to the notes API with the edge request id and the given headers and body. */
function requestTo(
  method: string,
  path: string,
  headers: Record<string, string>,
  body?: string,
): Request {
  next += 1;
  return new Request(`https://api.example.test${path}`, {
    method,
    headers: { [EdgeHeader.RequestId]: `req-parity-${next}`, ...headers },
    ...(body === undefined ? {} : { body }),
  });
}

/** Sends every case through `send` in order and answers what came back. */
async function run(
  cases: readonly Case[],
  send: (request: Request) => Promise<Response>,
): Promise<Answer[]> {
  const answers: Answer[] = [];
  for (const build of cases) answers.push(await read(await send(await build())));
  return answers;
}

describe("answerWorkerCall parity with the engine adapter", () => {
  afterEach(() => {
    PLATFORM_ENVIRONMENT_HOST.current = undefined;
    PLATFORM_ENVIRONMENT_HOST.settled = undefined;
    vi.unstubAllEnvs();
  });

  it("answers every case with the engine's status, body and headers", async () => {
    vi.stubEnv("STACKRA_BEARER_ISSUER", ISSUER);
    vi.stubEnv("STACKRA_BEARER_AUDIENCE", AUDIENCE);
    vi.stubEnv("STACKRA_ENVIRONMENT", "test");
    const tokenA = await userToken({
      userId: "usr_01j9z3k4m5n6p7q8r9s0t1v2a1",
      realm: Realm.Customer,
      scope: ACME,
    });
    const tokenB = await userToken({
      userId: "usr_01j9z3k4m5n6p7q8r9s0t1v2b1",
      realm: Realm.Customer,
      scope: GLOBEX,
    });
    const json = { "content-type": "application/json" };
    const oversized = "x".repeat(1_048_577);
    // Each case builds its request with a stable request id per position, so both runs carry the same ids.
    const casesOf = (offset: number): Case[] => {
      next = offset;
      return [
        // 401: a signed-in call with no token
        () => Promise.resolve(requestTo("GET", "/notes/note_a", {})),
        // 403: tenant A's token sent to tenant B's signed host
        () =>
          Promise.resolve(
            requestTo("GET", "/notes/note_a", {
              authorization: `Bearer ${tokenA}`,
              "x-test-signed-scope": GLOBEX.id,
            }),
          ),
        // 400: a body that is not a JSON object
        () =>
          Promise.resolve(
            requestTo("POST", "/notes", { ...json, authorization: `Bearer ${tokenA}` }, "[1, 2]"),
          ),
        // 413: a body over HttpConfig.maxBodyBytes
        () =>
          Promise.resolve(
            requestTo("POST", "/notes", { ...json, authorization: `Bearer ${tokenA}` }, oversized),
          ),
        // 429: a guard's rate limit, with its back-off headers
        () =>
          Promise.resolve(
            requestTo("GET", "/notes/note_a", {
              authorization: `Bearer ${tokenA}`,
              "x-test-flood": "1",
            }),
          ),
        // 404: tenant B reads tenant A's note
        () =>
          Promise.resolve(requestTo("GET", "/notes/note_a", { authorization: `Bearer ${tokenB}` })),
        // success, then the idempotent replay of it
        () =>
          Promise.resolve(
            requestTo(
              "POST",
              "/notes",
              { ...json, authorization: `Bearer ${tokenA}`, "idempotency-key": "idem-1" },
              JSON.stringify({ title: "First" }),
            ),
          ),
        () =>
          Promise.resolve(
            requestTo(
              "POST",
              "/notes",
              { ...json, authorization: `Bearer ${tokenA}`, "idempotency-key": "idem-1" },
              JSON.stringify({ title: "First" }),
            ),
          ),
        // 200: tenant A reads its own note
        () =>
          Promise.resolve(requestTo("GET", "/notes/note_a", { authorization: `Bearer ${tokenA}` })),
      ];
    };

    const engineRoutes = routesOf();
    const app = await createApp(NotesModule, { wiring: WIRING });
    let engine: Answer[];
    try {
      engine = await run(casesOf(0), (sent) => engineAnswer(app, engineRoutes, sent));
    } finally {
      await app.close();
    }

    const worker = createWorkerService(WIRING, { routes: routesOf() });
    const bindings = {
      STACKRA_BEARER_ISSUER: ISSUER,
      STACKRA_BEARER_AUDIENCE: AUDIENCE,
      STACKRA_ENVIRONMENT: "test",
      STACKRA_WORKER_PLATFORM: "test",
    };
    const ctx = { waitUntil: () => undefined, passThroughOnException: () => undefined, props: {} };
    const workers = await run(casesOf(0), (sent) => worker.fetch(sent, bindings, ctx));

    expect(engine.map((answer) => answer.status)).toEqual([
      401, 403, 400, 413, 429, 404, 200, 200, 200,
    ]);
    expect(workers).toEqual(engine);
    // the replay answered the first call's body
    expect(workers[7]?.body).toEqual(workers[6]?.body);
    expect(workers[8]?.headers["cache-control"]).toBe("private, no-store");
    expect(workers[5]?.body).toMatchObject({ code: "not_found", correlationId: "req-parity-6" });
  });
});
