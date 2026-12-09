/**
 * Stackra file contract:
 * Purpose: unit tests of `serveTypedCall` over the real `EdgeHeaderGuard` and its memory drivers: a call runs as the
 *          actor the host's auth handler verified, its tenant kept; with no actor it runs as a new anonymous visitor
 *          only where it lists the anonymous actor (else the generic 401), in the tenant the edge signed and none
 *          without; an anonymous actor from the auth data never counts as signed in; an actor whose tenant differs from
 *          the signed one is the generic 403; a request that fails a guard never reaches the call (generic 401 or
 *          403, naming no check), an edge-signed body is refused since a typed call has none, and a rate-limited guard
 *          keeps its 429 envelope; `credentials: "ignore"` drops the auth data; a refusal of the call is its kind's
 *          Encore code, status and problem details with the call's correlation id; the output is JSON data; a
 *          non-refusal error propagates, or, given a reporter, is reported once and answered as the `internal`
 *          problem (STA-3952); a stream output
 *          is a TypeError; an edge-signed typed POST runs by the header-only signature in its signed tenant, and a
 *          replayed or tenant-moved one is the generic 401 (STA-2946); no user token is held for forwarding; every
 *          authenticated answer is `private, no-store` (ADR 0325 rule 22) and an anonymous one `no-store`; a presented
 *          credential that verified nobody (a bad bearer or forwarded token Encore dropped, auth data mapped to no or an
 *          anonymous actor) is the generic 401 even where the call lists the anonymous actor, as in the raw mode
 *          (STA-2947); an API key (an `api_client` actor, or auth data with a
 *          key, scope or sandbox field, or a host's declared key field) is the generic 403 and never runs.
 *          The scope step (STA-3274): a signed-in caller's call gets the scope its token names, tenant B's caller
 *          naming tenant A in `X-Scope-Path` stays in tenant B, and an unresolved scope is the `scope_unresolved`
 *          envelope (403) with the call never run.
 * Boundary: test only; real Web Crypto signing with `signEdgeRequest` against real `Date.now()`.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0237 (STA-2934 note); ADR 0437 (decisions 4 and 8); ADR 0140.
 */
import { createHash } from "node:crypto";

import { Action } from "@stackra/actions";
import type { Container } from "@stackra/container";
import { ActorKind, Enum, Realm } from "@stackra/contracts";
import type { Actor } from "@stackra/contracts";
import {
  ErrorKind,
  MemoryErrorReporterDriver,
  problemOf,
  RateLimitedError,
  Refusal,
} from "@stackra/errors";
import { describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { EdgeHeader } from "#contracts/enums/edge-header.enum";
import { signEdgeHeaders } from "#core/functions/sign-edge-headers.function";
import { signEdgeRequest } from "#core/functions/sign-edge-request.function";
import { ENCORE_ERROR_CODES } from "#server/constants/encore-error-codes.constant";
import { ON_BEHALF_OF_TOKEN } from "#server/constants/on-behalf-of-token.constant";
import { MemoryEdgeNonceStoreDriver } from "#server/drivers/memory-edge-nonce-store.driver";
import { MemoryEdgeSigningKeysDriver } from "#server/drivers/memory-edge-signing-keys.driver";
import {
  A_USER,
  ACME,
  B_USER,
  refOf,
  scopedContainer,
  TWO_GRANTS,
} from "#server/__tests__/fixtures/scoped-service.fixture";
import { serveTypedCall } from "#server/functions/serve-typed-call.function";
import { EdgeHeaderGuard } from "#server/services/edge-header.guard";
import type { ServedCallOptions } from "#server/types/served-call-options.type";
import type { TypedCallOptions } from "#server/types/typed-call-options.type";

/** A call's container that binds no resolver chain, so the scope step leaves the call's options as they are. */
const NO_CHAIN = {
  has: () => false,
  get: () => {
    throw new Error("this test binds nothing");
  },
} as unknown as Pick<Container, "get" | "has">;

const SECRET = "edge-secret";
const SCOPE_A = "scp_01j9z3k4m5n6p7q8r9s0t1v2aa";
const SCOPE_B = "scp_01j9z3k4m5n6p7q8r9s0t1v2bb";

/** A signed-in member of tenant A, as the host's auth data maps to. */
const MEMBER: Actor = {
  kind: ActorKind.User,
  id: "usr_01j9z3k4m5n6p7q8r9s0t1v2a1" as never,
  realm: Realm.Customer,
  scopeId: SCOPE_A as never,
};

class OrderLockedError extends Refusal({ kind: ErrorKind.Conflict }) {}

/** A member's call. */
class CancelOrderAction extends Action({
  key: "order.cancel",
  actors: [ActorKind.User],
}) {
  async handle(): Promise<void> {}
}

/** A public page's action: its visitors may also be signed in elsewhere. */
class SubscribeAction extends Action({
  key: "newsletter.subscribe",
  actors: [ActorKind.Anonymous],
  credentials: "ignore",
}) {
  async handle(): Promise<void> {}
}

let next = 0;

/** A request as the edge forwards it, signed over `signed`, with no body (Encore parsed it). */
async function forwarded(signed: string, scope: string | null = null): Promise<Request> {
  const input = {
    scope,
    product: "commerce",
    surface: "console",
    realm: "staff",
    requestId: `req-${(next += 1)}`,
    timestamp: Math.floor(Date.now() / 1000),
    method: "GET",
    path: "/orders/ord_1",
    bodyHash: createHash("sha256").update(signed).digest("hex"),
  };
  const headers = new Headers({
    [EdgeHeader.Product]: input.product,
    [EdgeHeader.Surface]: input.surface,
    [EdgeHeader.Realm]: input.realm,
    [EdgeHeader.RequestId]: input.requestId,
    [EdgeHeader.Timestamp]: String(input.timestamp),
    [EdgeHeader.Signature]: await signEdgeRequest(input, SECRET),
  });
  if (scope !== null) headers.set(EdgeHeader.Scope, scope);
  return new Request("https://api.example.test/orders/ord_1", { method: "GET", headers });
}

/**
 * A typed POST as the edge forwards it with typed-route signing on (STA-2946): both signatures over one request id,
 * the body signature over `{"text":"typed"}`, and no body (Encore parsed it). `requestId` repeats a capture.
 */
async function headerSigned(scope: string | null, requestId = `typed-${(next += 1)}`) {
  const shared = {
    scope,
    product: "commerce",
    surface: "console",
    realm: "staff",
    requestId,
    timestamp: Math.floor(Date.now() / 1000),
    method: "POST",
    path: "/orders/ord_1/cancel",
  };
  const headers = new Headers({
    [EdgeHeader.Product]: shared.product,
    [EdgeHeader.Surface]: shared.surface,
    [EdgeHeader.Realm]: shared.realm,
    [EdgeHeader.RequestId]: shared.requestId,
    [EdgeHeader.Timestamp]: String(shared.timestamp),
    [EdgeHeader.Host]: "app.acme.example",
    [EdgeHeader.Signature]: await signEdgeRequest(
      { ...shared, bodyHash: createHash("sha256").update('{"text":"typed"}').digest("hex") },
      SECRET,
    ),
    [EdgeHeader.HeaderSignature]: await signEdgeHeaders(
      { ...shared, host: "app.acme.example" },
      SECRET,
    ),
  });
  if (scope !== null) headers.set(EdgeHeader.Scope, scope);
  return new Request("http://encore/orders/ord_1/cancel", { method: "POST", headers });
}

/** The edge guard over memory drivers. */
function edgeGuard(): EdgeHeaderGuard {
  const keys = new MemoryEdgeSigningKeysDriver();
  keys.secrets = [SECRET];
  return new EdgeHeaderGuard(keys, new MemoryEdgeNonceStoreDriver());
}

/** A typed call's options with a spy on the call; `overrides` replace any of them. */
function options(overrides: Partial<TypedCallOptions> = {}) {
  const execute = vi.fn(async (_actor: Actor, _call?: ServedCallOptions): Promise<unknown> => ({
    status: "cancelled",
    cancelledAt: new Date("2026-11-30T10:00:00.000Z"),
  }));
  const guard = vi.fn(async (_request: Request): Promise<void> => {});
  return {
    execute,
    guard,
    options: {
      request: new Request("https://api.example.test/orders/ord_1", {
        method: "PUT",
        headers: { authorization: "Bearer host-session" },
      }),
      actor: MEMBER,
      authData: { userID: MEMBER.id, actor: MEMBER },
      anonymous: false,
      action: CancelOrderAction,
      guard,
      execute,
      container: NO_CHAIN,
      ...overrides,
    } satisfies TypedCallOptions,
  };
}

describe(serveTypedCall, () => {
  it("runs the call as the actor the host's auth handler verified, its tenant kept, and answers JSON data", async () => {
    const { options: call, execute, guard } = options();
    const answer = await serveTypedCall(call);
    expect(guard).toHaveBeenCalledWith(call.request);
    expect(execute).toHaveBeenCalledWith(MEMBER, undefined);
    // dates travel as a raw adapter sends them: ISO strings
    expect(answer).toEqual({
      ok: true,
      output: { status: "cancelled", cancelledAt: "2026-11-30T10:00:00.000Z" },
      cacheControl: "private, no-store",
    });
  });

  it("answers undefined for a call with no output", async () => {
    const { options: call } = options({ execute: async () => undefined });
    expect(await serveTypedCall(call)).toEqual({
      ok: true,
      output: undefined,
      cacheControl: "private, no-store",
    });
  });

  it("refuses a call with no actor with the generic 401 unless it lists the anonymous actor", async () => {
    const { options: call, execute } = options({ actor: undefined });
    expect(await serveTypedCall(call)).toMatchObject({
      ok: false,
      code: "unauthenticated",
      status: 401,
      envelope: { code: "request_refused", category: "unauthenticated", retryable: false },
    });
    expect(execute).not.toHaveBeenCalled();
  });

  it("runs an anonymous-allowing call with no actor as a new visitor in no tenant", async () => {
    const { options: call, execute } = options({
      request: new Request("https://api.example.test/orders/status"),
      actor: undefined,
      authData: undefined,
      anonymous: true,
    });
    expect((await serveTypedCall(call)).ok).toBe(true);
    const actor = execute.mock.calls[0]?.[0];
    expect(actor?.kind).toBe(ActorKind.Anonymous);
    expect(actor?.id).toMatch(/^anon_/);
    expect(actor?.scopeId).toBeUndefined();
  });

  it("runs an anonymous call in the tenant the edge signed", async () => {
    const guard = edgeGuard();
    const { options: call, execute } = options({
      request: await forwarded("", SCOPE_A),
      actor: undefined,
      authData: undefined,
      anonymous: true,
      guard: (request) => guard.check(request),
    });
    expect((await serveTypedCall(call)).ok).toBe(true);
    expect(execute.mock.calls[0]?.[0]).toMatchObject({
      kind: ActorKind.Anonymous,
      scopeId: SCOPE_A,
    });
  });

  it("never counts an anonymous actor from the auth data as signed in", async () => {
    const anonymous: Actor = { kind: ActorKind.Anonymous, id: "anon_01j9z3k4m5n6p7q8r9s0t1v2a1" };
    const { options: call, execute } = options({ actor: anonymous });
    expect(await serveTypedCall(call)).toMatchObject({ ok: false, status: 401 });
    expect(execute).not.toHaveBeenCalled();
  });

  it("keeps the actor's tenant when it matches the signed one", async () => {
    const guard = edgeGuard();
    const { options: call, execute } = options({
      request: await forwarded("", SCOPE_A),
      guard: (request) => guard.check(request),
    });
    expect((await serveTypedCall(call)).ok).toBe(true);
    expect(execute).toHaveBeenCalledWith(MEMBER, undefined);
  });

  it("refuses an actor of another tenant than the one the edge signed, with the generic 403", async () => {
    const guard = edgeGuard();
    const { options: call, execute } = options({
      request: await forwarded("", SCOPE_B),
      guard: (request) => guard.check(request),
    });
    expect(await serveTypedCall(call)).toMatchObject({
      ok: false,
      code: "permission_denied",
      status: 403,
      envelope: { code: "request_refused", category: "forbidden", retryable: false },
    });
    expect(execute).not.toHaveBeenCalled();
  });

  it("refuses an edge-signed body, which a typed call never carries, and never runs the call", async () => {
    const guard = edgeGuard();
    const { options: call, execute } = options({
      request: await forwarded('{"reason":"late"}'),
      guard: (request) => guard.check(request),
    });
    expect(await serveTypedCall(call)).toMatchObject({ ok: false, status: 401 });
    expect(execute).not.toHaveBeenCalled();
  });

  it("runs an edge-signed typed POST by its header-only signature, in the signed tenant (STA-2946)", async () => {
    const guard = edgeGuard();
    const { options: call, execute } = options({
      request: await headerSigned(SCOPE_A),
      guard: (request) => guard.check(request),
    });
    expect((await serveTypedCall(call)).ok).toBe(true);
    expect(execute).toHaveBeenCalledWith(MEMBER, undefined);
    // an anonymous visitor acts in the tenant the header-only signature vouched for
    const visitor = options({
      request: await headerSigned(SCOPE_B),
      actor: undefined,
      authData: undefined,
      anonymous: true,
      action: SubscribeAction,
      guard: (request) => guard.check(request),
    });
    expect((await serveTypedCall(visitor.options)).ok).toBe(true);
    expect(visitor.execute.mock.calls[0]?.[0]).toMatchObject({
      kind: ActorKind.Anonymous,
      scopeId: SCOPE_B,
    });
  });

  it("refuses a replayed or tenant-moved typed POST with the generic 401, never running it", async () => {
    const guard = edgeGuard();
    const first = options({
      request: await headerSigned(SCOPE_A, "typed-captured"),
      guard: (request) => guard.check(request),
    });
    expect((await serveTypedCall(first.options)).ok).toBe(true);
    const replay = options({
      request: await headerSigned(SCOPE_A, "typed-captured"),
      guard: (request) => guard.check(request),
    });
    expect(await serveTypedCall(replay.options)).toMatchObject({ ok: false, status: 401 });
    expect(replay.execute).not.toHaveBeenCalled();
    const moved = await headerSigned(SCOPE_A);
    moved.headers.set(EdgeHeader.Scope, SCOPE_B);
    const other = options({ request: moved, guard: (request) => guard.check(request) });
    expect(await serveTypedCall(other.options)).toMatchObject({ ok: false, status: 401 });
    expect(other.execute).not.toHaveBeenCalled();
  });

  it("answers a refusing guard with the generic 401 or 403, naming no check", async () => {
    class OriginRefusedError extends Refusal({ kind: ErrorKind.Forbidden }) {}
    const { options: call, execute } = options({
      guard: async () => {
        throw OriginRefusedError.create();
      },
    });
    const answer = await serveTypedCall(call);
    expect(answer).toMatchObject({
      ok: false,
      code: "permission_denied",
      status: 403,
      envelope: { code: "request_refused", category: "forbidden", retryable: false },
    });
    expect(JSON.stringify(answer)).not.toContain("origin");
    expect(execute).not.toHaveBeenCalled();
  });

  it("keeps a rate-limited guard's envelope as a 429", async () => {
    const { options: call } = options({
      guard: async () => {
        throw RateLimitedError.create({ retryAfterMs: 3000 });
      },
    });
    expect(await serveTypedCall(call)).toMatchObject({
      ok: false,
      code: "resource_exhausted",
      status: 429,
      envelope: { code: "rate_limited", category: "rate_limited" },
    });
  });

  it("propagates a guard's non-refusal error", async () => {
    const outage = new Error("nonce store unreachable");
    const { options: call } = options({
      guard: async () => {
        throw outage;
      },
    });
    await expect(serveTypedCall(call)).rejects.toBe(outage);
  });

  it('drops the auth data of an action that declares credentials: "ignore"', async () => {
    const { options: call, execute } = options({ action: SubscribeAction, anonymous: true });
    expect((await serveTypedCall(call)).ok).toBe(true);
    expect(execute.mock.calls[0]?.[0]?.kind).toBe(ActorKind.Anonymous);
    const { options: closed } = options({ action: SubscribeAction, anonymous: false });
    expect(await serveTypedCall(closed)).toMatchObject({ ok: false, status: 401 });
  });

  it("answers a refusal of the call with its kind's Encore code, status and envelope", async () => {
    const { options: call } = options({
      execute: async () => {
        throw OrderLockedError.create();
      },
    });
    expect(await serveTypedCall(call)).toMatchObject({
      ok: false,
      code: "aborted",
      status: 409,
      envelope: { code: "order_locked", category: "conflict", retryable: false },
    });
  });

  it("answers a refusal as problem details carrying the call's correlation id (STA-3952)", async () => {
    const { options: call } = options({
      correlationId: "req_typed",
      execute: async () => {
        throw OrderLockedError.create();
      },
    });
    const answer = await serveTypedCall(call);
    expect(answer).toEqual({
      ok: false,
      code: "aborted",
      status: 409,
      envelope: problemOf(OrderLockedError.create(), { correlationId: "req_typed" }),
    });
  });

  it("reports a non-refusal error once and answers the internal problem, given a reporter (STA-3952)", async () => {
    const bug = new Error("bug: password=hunter2");
    const reporter = new MemoryErrorReporterDriver();
    const { options: call } = options({
      correlationId: "req_bug",
      reporter,
      execute: async () => {
        throw bug;
      },
    });
    const answer = await serveTypedCall(call);
    expect(answer).toEqual({
      ok: false,
      code: "internal",
      status: 500,
      envelope: problemOf({ kind: ErrorKind.Internal }, { correlationId: "req_bug" }),
    });
    expect(JSON.stringify(answer)).not.toContain("hunter2");
    expect(reporter.errors).toEqual([bug]);
    expect(reporter.contexts).toEqual([{ correlationId: "req_bug" }]);
  });

  it("propagates a non-refusal error of the call", async () => {
    const bug = new Error("bug");
    const { options: call } = options({
      execute: async () => {
        throw bug;
      },
    });
    await expect(serveTypedCall(call)).rejects.toBe(bug);
  });

  it("refuses to answer a stream or a Response, which a typed endpoint cannot send", async () => {
    const { options: streamed } = options({ execute: async () => new ReadableStream() });
    await expect(serveTypedCall(streamed)).rejects.toThrow(TypeError);
    const { options: raw } = options({ execute: async () => new Response("x") });
    await expect(serveTypedCall(raw)).rejects.toThrow(TypeError);
  });

  it("holds no user token for forwarding: the host's handler, not CallAuthenticator, verified it", async () => {
    let held: unknown = "unset";
    const { options: call } = options({
      execute: async () => {
        held = ON_BEHALF_OF_TOKEN.getStore();
        return {};
      },
    });
    await serveTypedCall(call);
    expect(held).toBeUndefined();
  });

  it("answers every authenticated call private, no-store (ADR 0325 rule 22), whatever carried the credential", async () => {
    const requests = {
      bearer: { authorization: "Bearer host-session" },
      cookie: { cookie: "sid=host-session" },
      // an auth handler may read its credential from a query parameter: the verified actor still makes it private
      "no credential header": {},
    } satisfies Record<string, Record<string, string>>;
    for (const [carried, headers] of Object.entries(requests)) {
      const request = new Request("https://api.example.test/orders/ord_1?token=t", {
        method: "PUT",
        headers,
      });
      for (const anonymous of [false, true]) {
        const { options: call } = options({ request, anonymous });
        const answer = await serveTypedCall(call);
        expect({ carried, anonymous, answer }).toMatchObject({
          carried,
          anonymous,
          answer: { ok: true, cacheControl: "private, no-store" },
        });
      }
    }
  });

  it("answers an anonymous call no-store, and private, no-store when its request is signed in", async () => {
    const unsigned = options({
      request: new Request("https://api.example.test/orders/status"),
      actor: undefined,
      authData: undefined,
      anonymous: true,
    });
    expect(await serveTypedCall(unsigned.options)).toMatchObject({
      ok: true,
      cacheControl: "no-store",
    });
    // credentials: "ignore" drops the actor, but the request still carried a credential: rule 22 keeps it private
    const ignored = options({ action: SubscribeAction, anonymous: true });
    expect(await serveTypedCall(ignored.options)).toMatchObject({
      ok: true,
      cacheControl: "private, no-store",
    });
  });

  it("refuses an API key or any credential carrying scopes or a sandbox flag with the generic 403, never running it", async () => {
    const key = { publicId: "key_01j9z3k4m5n6p7q8r9s0t1v2a1", scopes: ["orders:read"] };
    const marked = {
      "a key's CallAuthData": {
        userID: MEMBER.id,
        actor: MEMBER,
        call: { credential: key, sandbox: false },
      },
      "a credential field": { userID: MEMBER.id, actor: MEMBER, credential: key },
      scopes: { userID: MEMBER.id, actor: MEMBER, scopes: ["orders:read"] },
      "an empty scope list": { userID: MEMBER.id, actor: MEMBER, scopes: [] },
      "a sandbox flag, even false": { userID: MEMBER.id, actor: MEMBER, sandbox: false },
    } satisfies Record<string, Record<string, unknown>>;
    for (const [carried, authData] of Object.entries(marked))
      for (const anonymous of [false, true]) {
        const { options: call, execute } = options({ authData, anonymous });
        expect({ carried, anonymous, answer: await serveTypedCall(call) }).toMatchObject({
          carried,
          anonymous,
          answer: {
            ok: false,
            code: "permission_denied",
            status: 403,
            envelope: { code: "request_refused", category: "forbidden", retryable: false },
          },
        });
        expect(execute).not.toHaveBeenCalled();
      }
  });

  it("refuses an api_client actor, and a host's own declared key field", async () => {
    const client: Actor = {
      kind: ActorKind.ApiClient,
      id: "key_01j9z3k4m5n6p7q8r9s0t1v2a1" as never,
    };
    const asClient = options({ actor: client, authData: { userID: client.id } });
    expect(await serveTypedCall(asClient.options)).toMatchObject({ ok: false, status: 403 });
    expect(asClient.execute).not.toHaveBeenCalled();
    const declared = options({
      authData: { userID: MEMBER.id, apiKeyId: "key_01j9z3k4m5n6p7q8r9s0t1v2a1" },
      keyFields: ["apiKeyId"],
    });
    expect(await serveTypedCall(declared.options)).toMatchObject({ ok: false, status: 403 });
    expect(declared.execute).not.toHaveBeenCalled();
    // undeclared, the same field is the host's own data, and a null or undefined marker counts as absent
    for (const authData of [
      { userID: MEMBER.id, apiKeyId: "key_01j9z3k4m5n6p7q8r9s0t1v2a1" },
      { userID: MEMBER.id, call: undefined, scopes: null },
    ]) {
      const plain = options({ authData });
      expect((await serveTypedCall(plain.options)).ok).toBe(true);
    }
  });

  it('runs a credentials: "ignore" call anonymous even when the dropped auth data was a key', async () => {
    const { options: call, execute } = options({
      action: SubscribeAction,
      anonymous: true,
      authData: { userID: MEMBER.id, actor: MEMBER, call: { sandbox: true } },
    });
    expect((await serveTypedCall(call)).ok).toBe(true);
    expect(execute.mock.calls[0]?.[0]?.kind).toBe(ActorKind.Anonymous);
  });

  it("refuses a bad bearer on an anonymous-allowing call with the generic 401, as the raw mode, never anonymous", async () => {
    // Encore runs an auth: false endpoint without auth data when the host's handler throws Unauthenticated
    const { options: call, execute } = options({
      request: new Request("https://api.example.test/orders/status", {
        headers: { authorization: "Bearer revoked-or-forged" },
      }),
      actor: undefined,
      authData: undefined,
      anonymous: true,
    });
    expect(await serveTypedCall(call)).toMatchObject({
      ok: false,
      code: "unauthenticated",
      status: 401,
      envelope: { code: "request_refused", category: "unauthenticated", retryable: false },
    });
    expect(execute).not.toHaveBeenCalled();
  });

  it("refuses a forwarded user token that verified nobody with the generic 401", async () => {
    const { options: call, execute } = options({
      request: new Request("https://api.example.test/orders/status", {
        headers: { "stackra-on-behalf-of": "user-token" },
      }),
      actor: undefined,
      authData: null,
      anonymous: true,
    });
    expect(await serveTypedCall(call)).toMatchObject({ ok: false, status: 401 });
    expect(execute).not.toHaveBeenCalled();
  });

  it("refuses auth data the host's actor function maps to undefined with the generic 401", async () => {
    // a host handler that accepts a credential from elsewhere (a cookie) but whose actor function answers undefined
    const { options: call, execute } = options({
      request: new Request("https://api.example.test/orders/status", {
        headers: { cookie: "session=expired" },
      }),
      actor: undefined,
      authData: { userID: "usr_01j9z3k4m5n6p7q8r9s0t1v2a1" },
      anonymous: true,
    });
    expect(await serveTypedCall(call)).toMatchObject({ ok: false, status: 401 });
    expect(execute).not.toHaveBeenCalled();
  });

  it("refuses auth data that maps to an anonymous actor on an anonymous-allowing call with the generic 401", async () => {
    const anonymous: Actor = { kind: ActorKind.Anonymous, id: "anon_01j9z3k4m5n6p7q8r9s0t1v2a1" };
    const { options: call, execute } = options({ actor: anonymous, anonymous: true });
    expect(await serveTypedCall(call)).toMatchObject({ ok: false, status: 401 });
    expect(execute).not.toHaveBeenCalled();
  });

  it("runs an anonymous-allowing call anonymous when it presented no credential, even with a cookie", async () => {
    // a consent cookie is no credential: only the headers the raw mode verifies, or auth data, count
    const { options: call, execute } = options({
      request: new Request("https://api.example.test/orders/status", {
        headers: { cookie: "consent=yes" },
      }),
      actor: undefined,
      authData: undefined,
      anonymous: true,
    });
    expect(await serveTypedCall(call)).toMatchObject({
      ok: true,
      cacheControl: "private, no-store",
    });
    expect(execute.mock.calls[0]?.[0]?.kind).toBe(ActorKind.Anonymous);
  });

  it("maps every refusal kind to an Encore code", () => {
    for (const kind of Enum.values(ErrorKind))
      expect(ENCORE_ERROR_CODES[kind]).toMatch(/^[a-z_]+$/);
  });
});

/** Runs one typed call as `actor` over the scoped fixture, with `X-Scope-Path` when `header` is given. */
const typedAs = async (actor: Actor, header?: string) => {
  const execute = vi.fn(async (_actor: Actor, _call?: ServedCallOptions) => ({ ok: true }));
  const answer = await serveTypedCall({
    container: scopedContainer(),
    request: new Request("https://api.example.test/notes", {
      method: "POST",
      headers: header === undefined ? {} : { "x-scope-path": header },
    }),
    actor,
    authData: { userID: actor.id, actor },
    anonymous: false,
    action: CancelOrderAction,
    guard: async () => {},
    execute,
  });
  return { answer, execute };
};

describe("serveTypedCall's scope step (STA-3274)", () => {
  it("runs a tenant user's call in the scope its token names", async () => {
    const { answer, execute } = await typedAs(A_USER);
    expect(answer.ok).toBe(true);
    expect(execute).toHaveBeenCalledWith(A_USER, { scope: refOf(ACME) });
  });

  it("refuses tenant B's caller naming tenant A in X-Scope-Path with 403, never running it (review R1)", async () => {
    const { answer, execute } = await typedAs(B_USER, ACME.path);
    expect(answer).toMatchObject({
      ok: false,
      status: 403,
      envelope: { code: "scope_unresolved" },
    });
    expect(execute).not.toHaveBeenCalled();
  });

  it("answers an unresolved scope with the scope_unresolved envelope and never runs the call", async () => {
    const { answer, execute } = await typedAs(TWO_GRANTS);
    expect(answer).toMatchObject({
      ok: false,
      status: 403,
      envelope: { code: "scope_unresolved", category: "forbidden" },
    });
    expect(execute).not.toHaveBeenCalled();
  });
});
