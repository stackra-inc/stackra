/**
 * Stackra file contract:
 * Purpose: unit tests of `handleRequest`: an unknown host is 404 and reaches no origin; a forwarded request goes to the
 *          origin with the same path, query, method and body, without the client's spoofed edge headers, and passes the
 *          API's own `EdgeHeaderGuard` (the signing round trip, tenant and platform host, with a body); a tampered
 *          forwarded body fails that guard; a valid JWT bearer token is forwarded untouched; an expired one, one for
 *          another audience, one under an unknown kid and an `alg: none` one are 401 at the edge; an opaque bearer token
 *          passes to the API. With typed-route signing on, the forwarded headers carry the lower-cased public host and
 *          a header-only signature (spoofed ones stripped) that `serveTypedCall` accepts on a body-less typed request,
 *          while the body signature still passes raw mode; with it off neither header is sent and a typed POST is the
 *          generic 401 (STA-2946). A client's own request id is never trusted: the edge mints one, sends it as
 *          `x-request-id` and, until 0.38.0, as the legacy `x-figentra-request-id`, and echoes it on the answer
 *          (STA-3949).
 * Boundary: test only; real Web Crypto (an RS256 key pair per run), a recording origin fetch, and the real
 *           `EdgeHeaderGuard` with its memory drivers from `@stackra/app/server`.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0437 (decisions 2 and 4; Enforcement); ADR 0206 (decision 8).
 */
import {
  EdgeHeaderGuard,
  MemoryEdgeNonceStoreDriver,
  MemoryEdgeSigningKeysDriver,
  serveTypedCall,
} from "@stackra/app/server";
import { EdgeHeader } from "@stackra/app/contracts";
import { buildConfig } from "@stackra/config";
import { CspConfig } from "@stackra/csp";

import { handleRequest } from "#src/http/handle-request";
import type { EdgeDeps } from "#src/interfaces/edge-deps.interface";

/**
 * The request container these anonymous typed calls run with. `serveTypedCall` requires one since STA-3274 (the
 * scope step reads a signed-in caller's resolver chain from it); an anonymous call never resolves a scope, so an
 * empty container that binds nothing is the honest stand-in. Asking it for anything fails the test loudly.
 */
const anonymousContainer = {
  has: (): boolean => false,
  get: (): never => {
    throw new Error("an anonymous typed call should not resolve anything from the container");
  },
};

const SECRET = "edge-secret";
const ISSUER = "https://auth.acme.example";
const AUDIENCE = "project-1";
/** The scope a host resolves to: a well-formed `scp_` public id, the only scope the API's `EdgeHeaderGuard` trusts. */
const HOST_SCOPE = "scp_01j9z3k4m5n6p7q8r9s0t1v2wa";
const NOW = new Date();
const SECONDS = Math.floor(NOW.getTime() / 1000);

const b64 = (value: Uint8Array | object): string =>
  btoa(
    String.fromCodePoint(
      ...(value instanceof Uint8Array ? value : new TextEncoder().encode(JSON.stringify(value))),
    ),
  )
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");

const pair = await crypto.subtle.generateKey(
  {
    name: "RSASSA-PKCS1-v1_5",
    modulusLength: 2048,
    publicExponent: new Uint8Array([1, 0, 1]),
    hash: "SHA-256",
  },
  true,
  ["sign", "verify"],
);
const publicJwk = await crypto.subtle.exportKey("jwk", pair.publicKey);

/** An RS256 token under `kid` (k1 by default). */
async function jwt(claims: Record<string, unknown>, kid = "k1"): Promise<string> {
  const signing = `${b64({ alg: "RS256", kid })}.${b64(claims)}`;
  const signature = await crypto.subtle.sign(
    "RSASSA-PKCS1-v1_5",
    pair.privateKey,
    new TextEncoder().encode(signing),
  );
  return `${signing}.${b64(new Uint8Array(signature))}`;
}

const claims = { iss: ISSUER, aud: AUDIENCE, sub: "u1", exp: SECONDS + 300 };

/** Deps over a recording origin; `forwarded` holds what reached it. */
function edge(
  framers: (path: string) => Promise<readonly string[] | undefined> = async () => undefined,
  signTypedHeaders = false,
) {
  const forwarded: Request[] = [];
  let id = 0;
  const deps: EdgeDeps = {
    settings: {
      origin: "https://api.internal.example",
      hosts: {
        "app.acme.example": {
          product: "commerce",
          surface: "console",
          realm: "staff",
          scope: HOST_SCOPE,
        },
        "figentra.example": { product: "os", surface: "landing", realm: "public", scope: null },
        "checkout.pay.example": {
          product: "pay",
          surface: "checkout",
          realm: "public",
          scope: null,
        },
      },
      issuer: ISSUER,
      audience: AUDIENCE,
      keysSeconds: 3600,
      leewaySeconds: 60,
      csp: {
        "pay.checkout": buildConfig(CspConfig, {
          values: { frameAncestors: { "/c/*": "request" } },
        }),
      },
      baselineCsp: buildConfig(CspConfig),
      frameAncestorsSeconds: 60,
      signTypedHeaders,
    },
    secret: SECRET,
    keys: async (kid) => (kid === "k1" ? publicJwk : null),
    fetcher: (async (input: Request) => {
      forwarded.push(input);
      return new Response("ok");
    }) as unknown as typeof fetch,
    now: () => NOW,
    requestId: () => `req-${++id}`,
    frameAncestors: { resolve: async (_host, _hostname, path) => framers(path) },
  };
  return { deps, forwarded };
}

/** The API's own guard, trusting the Worker's secret. */
function apiGuard(): EdgeHeaderGuard {
  const keys = new MemoryEdgeSigningKeysDriver();
  keys.secrets = [SECRET];
  return new EdgeHeaderGuard(keys, new MemoryEdgeNonceStoreDriver());
}

/** The typed action the two typed-route cases run; the guard decides before it would. */
class NoteCreate {
  readonly key = "notes.note.create";
}

describe("handleRequest", () => {
  it("answers an unknown host 404 and forwards nothing", async () => {
    const { deps, forwarded } = edge();
    const response = await handleRequest(new Request("https://unknown.example/api/x"), deps);
    expect(response.status).toBe(404);
    expect(forwarded).toHaveLength(0);
  });

  it("forwards to the origin without spoofed edge headers, signed so the API guard accepts it", async () => {
    const { deps, forwarded } = edge();
    const inbound = new Request("https://app.acme.example/api/orders?page=2", {
      method: "POST",
      body: JSON.stringify({ total: 5 }),
      headers: {
        "content-type": "application/json",
        [EdgeHeader.Scope]: "scp_evil",
        [EdgeHeader.Realm]: "ops",
        [EdgeHeader.Signature]: "forged",
      },
    });
    expect((await handleRequest(inbound, deps)).status).toBe(200);
    const [out] = forwarded;
    if (out === undefined) throw new Error("nothing forwarded");
    expect(out.url).toBe("https://api.internal.example/api/orders?page=2");
    expect(out.method).toBe("POST");
    expect(out.headers.get("content-type")).toBe("application/json");
    expect(out.headers.get(EdgeHeader.Scope)).toBe(HOST_SCOPE);
    expect(out.headers.get(EdgeHeader.Realm)).toBe("staff");
    expect(out.headers.get(EdgeHeader.Signature)).not.toBe("forged");
    expect(await out.clone().text()).toBe('{"total":5}');
    await expect(apiGuard().check(out)).resolves.toBeUndefined();
  });

  it("mints the request id on public ingress, sends it under both names and echoes it to the client", async () => {
    const { deps, forwarded } = edge();
    const answered = await handleRequest(
      new Request("https://app.acme.example/api/orders", {
        headers: { "x-request-id": "client-chosen", [EdgeHeader.LegacyRequestId]: "spoofed" },
      }),
      deps,
    );
    const [out] = forwarded;
    if (out === undefined) throw new Error("nothing forwarded");
    const minted = out.headers.get(EdgeHeader.RequestId);
    expect(EdgeHeader.RequestId).toBe("x-request-id");
    expect(minted).toMatch(/^req-\d+$/);
    expect(out.headers.get(EdgeHeader.LegacyRequestId)).toBe(minted);
    expect(answered.headers.get("x-request-id")).toBe(minted);
    await expect(apiGuard().check(out)).resolves.toBeUndefined();
  });

  it("signs a platform host without a scope header, and the API guard accepts it", async () => {
    const { deps, forwarded } = edge();
    await handleRequest(
      new Request("https://figentra.example/api/pages", {
        headers: { [EdgeHeader.Scope]: "scp_evil" },
      }),
      deps,
    );
    const [out] = forwarded;
    if (out === undefined) throw new Error("nothing forwarded");
    expect(out.headers.get(EdgeHeader.Scope)).toBeNull();
    await expect(apiGuard().check(out)).resolves.toBeUndefined();
  });

  it("produces a signature the API guard refuses once the body is changed", async () => {
    const { deps, forwarded } = edge();
    await handleRequest(
      new Request("https://app.acme.example/api/orders", { method: "POST", body: "a" }),
      deps,
    );
    const [out] = forwarded;
    if (out === undefined) throw new Error("nothing forwarded");
    const tampered = new Request(out.url, { method: "POST", headers: out.headers, body: "b" });
    await expect(apiGuard().check(tampered)).rejects.toBeDefined();
  });

  it("signs typed routes header-only when on, so a typed call passes the API guard without its body (STA-2946)", async () => {
    const { deps, forwarded } = edge(undefined, true);
    const inbound = new Request("https://App.Acme.Example/app/notes?draft=1", {
      method: "POST",
      body: '{"text":"typed"}',
      headers: { [EdgeHeader.Host]: "evil.example", [EdgeHeader.HeaderSignature]: "forged" },
    });
    await handleRequest(inbound, deps);
    const [out] = forwarded;
    if (out === undefined) throw new Error("nothing forwarded");
    expect(out.headers.get(EdgeHeader.Host)).toBe("app.acme.example");
    expect(out.headers.get(EdgeHeader.HeaderSignature)).not.toBe("forged");
    // the request a typed Encore endpoint rebuilds: the same headers, no body
    const typed = new Request(`http://encore/app/notes?draft=1`, {
      method: "POST",
      headers: out.headers,
    });
    const guard = apiGuard();
    const answer = await serveTypedCall({
      request: typed,
      actor: undefined,
      authData: undefined,
      anonymous: true,
      container: anonymousContainer,
      action: NoteCreate,
      guard: (request) => guard.check(request),
      execute: async () => ({ id: "note_1" }),
    });
    expect(answer).toMatchObject({ ok: true, output: { id: "note_1" } });
    // raw mode is unchanged: the forwarded request, body and all, passes on its body signature
    await expect(apiGuard().check(out)).resolves.toBeUndefined();
  });

  it("sends no host or header-only signature with typed-route signing off, so a typed POST is refused", async () => {
    const { deps, forwarded } = edge();
    await handleRequest(
      new Request("https://app.acme.example/app/notes", { method: "POST", body: "{}" }),
      deps,
    );
    const [out] = forwarded;
    if (out === undefined) throw new Error("nothing forwarded");
    expect(out.headers.get(EdgeHeader.Host)).toBeNull();
    expect(out.headers.get(EdgeHeader.HeaderSignature)).toBeNull();
    const guard = apiGuard();
    const answer = await serveTypedCall({
      request: new Request("http://encore/app/notes", { method: "POST", headers: out.headers }),
      actor: undefined,
      authData: undefined,
      anonymous: true,
      container: anonymousContainer,
      action: NoteCreate,
      guard: (request) => guard.check(request),
      execute: async () => ({ id: "note_1" }),
    });
    expect(answer).toMatchObject({ ok: false, status: 401 });
  });

  it("forwards a valid bearer token untouched", async () => {
    const { deps, forwarded } = edge();
    const token = await jwt(claims);
    const response = await handleRequest(
      new Request("https://app.acme.example/api/me", {
        headers: { authorization: `Bearer ${token}` },
      }),
      deps,
    );
    expect(response.status).toBe(200);
    expect(forwarded[0]?.headers.get("authorization")).toBe(`Bearer ${token}`);
  });

  it.each([
    ["expired", () => jwt({ ...claims, exp: SECONDS - 120 })],
    ["for another audience", () => jwt({ ...claims, aud: "project-2" })],
    ["under an unknown kid", () => jwt(claims, "k9")],
    ["alg none", async () => `${b64({ alg: "none", kid: "k1" })}.${b64(claims)}.`],
  ])("answers a bearer token %s 401 and forwards nothing", async (_name, make) => {
    const { deps, forwarded } = edge();
    const response = await handleRequest(
      new Request("https://app.acme.example/api/me", {
        headers: { authorization: `Bearer ${await make()}` },
      }),
      deps,
    );
    expect(response.status).toBe(401);
    expect(response.headers.get("www-authenticate")).toBe('Bearer error="invalid_token"');
    expect(forwarded).toHaveLength(0);
  });

  it("passes an opaque bearer token to the API", async () => {
    const { deps, forwarded } = edge();
    const response = await handleRequest(
      new Request("https://app.acme.example/api/me", {
        headers: { authorization: "Bearer stk_opaque_key" },
      }),
      deps,
    );
    expect(response.status).toBe(200);
    expect(forwarded).toHaveLength(1);
  });

  it("sends the baseline security headers and policy on a plain surface, and on its own 404", async () => {
    const { deps } = edge(async () => ["https://shop.example"]);
    for (const url of ["https://app.acme.example/c/x", "https://unknown.example/"]) {
      const response = await handleRequest(new Request(url), deps);
      expect(response.headers.get("x-frame-options")).toBe("DENY");
      expect(response.headers.get("x-content-type-options")).toBe("nosniff");
      expect(response.headers.get("strict-transport-security")).toContain("max-age=");
      expect(response.headers.get("content-security-policy")).toContain("frame-ancestors 'none'");
    }
  });

  it("lets the resolved framers frame a request path, and nothing else", async () => {
    const asked: string[] = [];
    const { deps } = edge(async (path) => {
      asked.push(path);
      return ["https://shop.example"];
    });
    const framed = await handleRequest(
      new Request("https://checkout.pay.example/c/cs_01?x=1"),
      deps,
    );
    expect(framed.headers.get("content-security-policy")).toContain(
      "frame-ancestors https://shop.example",
    );
    expect(framed.headers.has("x-frame-options")).toBe(false);
    const other = await handleRequest(new Request("https://checkout.pay.example/account"), deps);
    expect(other.headers.get("content-security-policy")).toContain("frame-ancestors 'none'");
    expect(other.headers.get("x-frame-options")).toBe("DENY");
    expect(asked).toEqual(["/c/cs_01"]);
  });

  it.each([
    [
      "throws",
      async () => {
        throw new Error("down");
      },
    ],
    ["answers nothing", async () => undefined],
    ["answers a wildcard", async () => ["*"]],
    ["answers a non-origin", async () => ["https://shop.example/c"]],
  ])("fails closed to 'none' when the resolver %s", async (_name, framers) => {
    const { deps } = edge(framers);
    const response = await handleRequest(new Request("https://checkout.pay.example/c/cs_01"), deps);
    expect(response.status).toBe(200);
    expect(response.headers.get("content-security-policy")).toContain("frame-ancestors 'none'");
    expect(response.headers.get("x-frame-options")).toBe("DENY");
  });

  it("keeps the origin's own policy, which carries its nonce", async () => {
    const { deps } = edge();
    const fetcher = (async () =>
      new Response("ok", {
        headers: { "content-security-policy": "script-src 'nonce-abc'" },
      })) as unknown as typeof fetch;
    const response = await handleRequest(new Request("https://app.acme.example/"), {
      ...deps,
      fetcher,
    });
    expect(response.headers.get("content-security-policy")).toBe("script-src 'nonce-abc'");
    expect(response.headers.get("x-frame-options")).toBe("DENY");
  });
});
