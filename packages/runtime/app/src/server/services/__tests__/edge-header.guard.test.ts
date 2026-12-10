/**
 * Stackra file contract:
 * Purpose: unit tests of `EdgeHeaderGuard`: it runs first (order -100); it lets through a request signed with
 *          either active key, a platform host's request without a scope, and a request with no edge header at all (not
 *          edge traffic: authentication decides), a lone `x-request-id` among them (the gateway and every hop send it);
 *          it verifies a request signed under the legacy request id header (an edge before 0.38); it refuses any edge
 *          header without a signature (an identity header, or only a legacy request id or timestamp), an unknown key, a tampered body or path, a timestamp outside the window
 *          either side (on a pinned clock, both edges accepted), a missing identity header, a replayed request id, and
 *          every signature when no key is active. It records a request's signed tenant only once the signature and
 *          the request id verified: never for a platform host, a request with no edge header or a refused one; a
 *          correctly signed scope that is not an `scp_` public id is refused (fail closed). With the `cache` nonce
 *          store, a request accepted by one instance is refused as a replay by another that shares the store (with
 *          per-instance `memory` stores it would pass there), and a store that cannot claim fails the check closed.
 *          A typed call's body-less request (STA-2946) passes on the header-only signature and records its tenant; a
 *          forged one (unknown key, or a host, path, method or tenant it does not cover), one without the host header,
 *          a replay (one instance or a shared store) and a stale or future one are refused; on a raw request the
 *          header-only signature counts for nothing (the body signature still decides); a typed call the Worker signed
 *          over its body only is refused, since the body is gone.
 * Boundary: test only; real Web Crypto, the memory drivers (one `MemoryCacheDriver` as the store two instances share),
 *           and requests built as the edge Worker forwards them.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0437 (decisions 4 and 8; Enforcement); ADR 0457.
 */
import { createHash } from "node:crypto";

import { buildConfig } from "@stackra/config";
import {
  CacheConfig,
  MemoryCacheDriver,
  NoneCacheMetricsDriver,
  SharedCacheNamespaceDriver,
} from "@stackra/cache";
import { Cache } from "@stackra/cache/contracts";
import { SystemClockDriver } from "@stackra/container";
import { isRefusal } from "@stackra/errors";
import { describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { EdgeHeader } from "#contracts/enums/edge-header.enum";
import { signEdgeHeaders } from "#core/functions/sign-edge-headers.function";
import { signEdgeRequest } from "#core/functions/sign-edge-request.function";
import type { EdgeNonceStore } from "#contracts/ports/edge-nonce-store.port";
import { TYPED_EDGE_REQUESTS } from "#server/constants/typed-edge-requests.constant";
import { VERIFIED_EDGE_SCOPE } from "#server/constants/verified-edge-scope.constant";
import { CacheEdgeNonceStoreDriver } from "#server/drivers/cache-edge-nonce-store.driver";
import { MemoryEdgeNonceStoreDriver } from "#server/drivers/memory-edge-nonce-store.driver";
import { MemoryEdgeSigningKeysDriver } from "#server/drivers/memory-edge-signing-keys.driver";
import { EdgeSignatureInvalidError } from "#server/errors/edge-signature-invalid.error";
import { EdgeHeaderGuard } from "#server/services/edge-header.guard";

/** What a test varies on a forwarded request. */
interface Forwarded {
  key?: string;
  scope?: string | null;
  requestId?: string;
  timestamp?: number;
  body?: string;
  sentBody?: string;
  path?: string;
}

let next = 0;

/** A request as the edge Worker forwards it, signed over `body` and sent with `sentBody` (default `body`). */
async function forwarded(options: Forwarded = {}): Promise<Request> {
  const body = options.body ?? '{"total":10}';
  const path = options.path ?? "/api/orders?page=1";
  const scope = options.scope === undefined ? "scp_01j9z3k4m5n6p7q8r9s0t1v2wa" : options.scope;
  const input = {
    scope,
    product: "commerce",
    surface: "console",
    realm: "staff",
    requestId: options.requestId ?? `req-${(next += 1)}`,
    timestamp: options.timestamp ?? Math.floor(Date.now() / 1000),
    method: "POST",
    path,
    bodyHash: createHash("sha256").update(body).digest("hex"),
  };
  const headers = new Headers({
    [EdgeHeader.Product]: input.product,
    [EdgeHeader.Surface]: input.surface,
    [EdgeHeader.Realm]: input.realm,
    [EdgeHeader.RequestId]: input.requestId,
    [EdgeHeader.Timestamp]: String(input.timestamp),
    [EdgeHeader.Signature]: await signEdgeRequest(input, options.key ?? "next"),
  });
  if (scope !== null) headers.set(EdgeHeader.Scope, scope);
  return new Request(`https://api.example.test${path}`, {
    method: "POST",
    headers,
    body: options.sentBody ?? body,
  });
}

/** A guard over memory drivers holding `secrets`, with its own memory nonce store unless `nonces` is given. */
function guard(
  secrets: string[] = ["next", "previous"],
  nonces: EdgeNonceStore = new MemoryEdgeNonceStoreDriver(),
) {
  const keys = new MemoryEdgeSigningKeysDriver();
  keys.secrets = secrets;
  return new EdgeHeaderGuard(keys, nonces);
}

/** A memory cache standing in for the store every instance of a region shares. */
function sharedCache(): MemoryCacheDriver {
  return new MemoryCacheDriver(
    buildConfig(CacheConfig),
    new SharedCacheNamespaceDriver(),
    new SystemClockDriver(),
    new NoneCacheMetricsDriver(),
  );
}

/** Whether `check` refused with `EdgeSignatureInvalidError`. */
async function refuses(subject: EdgeHeaderGuard, request: Request): Promise<boolean> {
  try {
    await subject.check(request);
    return false;
  } catch (error) {
    return isRefusal(error, EdgeSignatureInvalidError);
  }
}

describe("EdgeHeaderGuard", () => {
  it("runs before every other server check", () => {
    expect(guard().order).toBe(-100);
    expect(guard().maxAge).toBe(60);
  });

  it("lets through a request signed with either active key", async () => {
    await expect(guard().check(await forwarded({ key: "next" }))).resolves.toBeUndefined();
    await expect(guard().check(await forwarded({ key: "previous" }))).resolves.toBeUndefined();
  });

  it("lets through a platform host's request without a scope header", async () => {
    await expect(guard().check(await forwarded({ scope: null }))).resolves.toBeUndefined();
  });

  it("refuses an unknown key, and every signature when no key is active", async () => {
    expect(await refuses(guard(), await forwarded({ key: "retired" }))).toBe(true);
    expect(await refuses(guard([]), await forwarded())).toBe(true);
  });

  it("refuses a body or path the signature does not cover", async () => {
    expect(await refuses(guard(), await forwarded({ sentBody: '{"total":1}' }))).toBe(true);
    const request = await forwarded();
    const moved = new Request("https://api.example.test/api/refunds", {
      method: "POST",
      headers: request.headers,
      body: '{"total":10}',
    });
    expect(await refuses(guard(), moved)).toBe(true);
  });

  it("refuses a timestamp outside the window on either side, and accepts one on its edge", async () => {
    // Only Date is pinned: the guard reads the clock after signing, so a real second tick could move the edge.
    vi.useFakeTimers({ now: new Date("2026-10-30T09:00:00.000Z"), toFake: ["Date"] });
    try {
      const now = Math.floor(Date.now() / 1000);
      expect(await refuses(guard(), await forwarded({ timestamp: now - 60 }))).toBe(false);
      expect(await refuses(guard(), await forwarded({ timestamp: now + 60 }))).toBe(false);
      expect(await refuses(guard(), await forwarded({ timestamp: now - 61 }))).toBe(true);
      expect(await refuses(guard(), await forwarded({ timestamp: now + 61 }))).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

  it("refuses a replayed request id", async () => {
    const subject = guard();
    await subject.check(await forwarded({ requestId: "req-replay" }));
    expect(await refuses(subject, await forwarded({ requestId: "req-replay" }))).toBe(true);
  });

  it("refuses a request replayed against another instance that shares the cache nonce store", async () => {
    const shared = sharedCache();
    const one = guard(undefined, new CacheEdgeNonceStoreDriver(shared));
    const two = guard(undefined, new CacheEdgeNonceStoreDriver(shared));
    const captured = await forwarded({ requestId: "req-captured" });
    const replay = captured.clone();
    await expect(one.check(captured)).resolves.toBeUndefined();
    expect(await refuses(two, replay)).toBe(true);
    expect(VERIFIED_EDGE_SCOPE.has(replay)).toBe(false);
  });

  it("lets that replay through on a second instance with its own memory store: why a region needs cache", async () => {
    const captured = await forwarded({ requestId: "req-per-instance" });
    const replay = captured.clone();
    await guard().check(captured);
    await expect(guard().check(replay)).resolves.toBeUndefined();
  });

  it("fails closed when the nonce store cannot claim: a cache with no atomic add lets nothing through", async () => {
    class NoAddCache extends Cache {
      get = vi.fn();

      put = vi.fn();

      remember = vi.fn();

      forget = vi.fn();

      forgetTag = vi.fn();
    }
    const subject = guard(undefined, new CacheEdgeNonceStoreDriver(new NoAddCache()));
    const request = await forwarded();
    await expect(subject.check(request)).rejects.toThrow("NoAddCache does not support add");
    expect(VERIFIED_EDGE_SCOPE.has(request)).toBe(false);
  });

  it("refuses a signed request missing an identity header", async () => {
    const request = await forwarded();
    request.headers.delete(EdgeHeader.Realm);
    expect(await refuses(guard(), request)).toBe(true);
  });

  it("lets through a request with no edge header, which authentication then decides", async () => {
    const call = new Request("https://api.example.test/api/orders", {
      method: "POST",
      headers: { authorization: "Bearer service-token" },
      body: "{}",
    });
    await expect(guard([]).check(call)).resolves.toBeUndefined();
  });

  it("refuses an identity header without a signature, even with no key active", async () => {
    for (const name of [
      EdgeHeader.Scope,
      EdgeHeader.Product,
      EdgeHeader.Surface,
      EdgeHeader.Realm,
    ]) {
      const spoofed = new Request("https://api.example.test/api/orders", {
        headers: { [name]: "x" },
      });
      expect(await refuses(guard([]), spoofed)).toBe(true);
    }
  });

  it("refuses a lone legacy request id or timestamp without a signature", async () => {
    for (const name of [EdgeHeader.LegacyRequestId, EdgeHeader.Timestamp]) {
      const partial = new Request("https://api.example.test/api/orders", {
        headers: { [name]: "1" },
      });
      expect(await refuses(guard(), partial)).toBe(true);
    }
  });

  it("lets a lone x-request-id through: the API gateway and every hop send it, so it is not edge traffic", async () => {
    expect(EdgeHeader.RequestId).toBe("x-request-id");
    const hop = new Request("https://api.example.test/api/orders", {
      headers: { [EdgeHeader.RequestId]: "req_from_gateway" },
    });
    await expect(guard().check(hop)).resolves.toBeUndefined();
  });

  it("verifies a request an edge Worker before 0.38 signed under the legacy request id header", async () => {
    const current = await forwarded({ requestId: "req-legacy-1" });
    const headers = new Headers(current.headers);
    headers.delete(EdgeHeader.RequestId);
    headers.set(EdgeHeader.LegacyRequestId, "req-legacy-1");
    const legacy = new Request(current.url, { method: "POST", headers, body: '{"total":10}' });
    await expect(guard().check(legacy)).resolves.toBeUndefined();
    const unsigned = new Headers(headers);
    unsigned.delete(EdgeHeader.LegacyRequestId);
    const missing = new Request(current.url, {
      method: "POST",
      headers: unsigned,
      body: '{"total":10}',
    });
    expect(await refuses(guard(), missing)).toBe(true);
  });

  it("records the signed tenant of a verified request, for the call to act in", async () => {
    const request = await forwarded({ scope: "scp_01j9z3k4m5n6p7q8r9s0t1v2a1" });
    await guard().check(request);
    expect(VERIFIED_EDGE_SCOPE.get(request)).toBe("scp_01j9z3k4m5n6p7q8r9s0t1v2a1");
  });

  it("records no tenant for a platform host or a request with no edge header", async () => {
    const platform = await forwarded({ scope: null });
    await guard().check(platform);
    expect(VERIFIED_EDGE_SCOPE.has(platform)).toBe(false);
    const plain = new Request("https://api.example.test/api/orders");
    await guard().check(plain);
    expect(VERIFIED_EDGE_SCOPE.has(plain)).toBe(false);
  });

  it("records no tenant for a request it refuses, a replay included", async () => {
    const forged = await forwarded({ key: "retired" });
    expect(await refuses(guard(), forged)).toBe(true);
    expect(VERIFIED_EDGE_SCOPE.has(forged)).toBe(false);
    const subject = guard();
    await subject.check(await forwarded({ requestId: "req-twice" }));
    const replayed = await forwarded({ requestId: "req-twice" });
    expect(await refuses(subject, replayed)).toBe(true);
    expect(VERIFIED_EDGE_SCOPE.has(replayed)).toBe(false);
  });

  it("refuses a correctly signed scope that is not a tenant's public id, and records nothing", async () => {
    const request = await forwarded({ scope: "scope-1" });
    expect(await refuses(guard(), request)).toBe(true);
    expect(VERIFIED_EDGE_SCOPE.has(request)).toBe(false);
  });
});

/** What a test varies on a typed call's request. */
interface TypedForwarded {
  key?: string;
  scope?: string | null;
  requestId?: string;
  timestamp?: number;
  host?: string | null;
  signedHost?: string;
  method?: string;
  signedMethod?: string;
  path?: string;
  signedPath?: string;
  /** Sign only the body signature, as a Worker with typed-route signing off does. */
  bodyOnly?: boolean;
  /** Leave the request out of `TYPED_EDGE_REQUESTS`, as a raw endpoint's request is. */
  raw?: boolean;
}

/**
 * A typed call's request as `serveTypedCall` hands it to the guards: the headers the edge Worker forwarded (both
 * signatures, over the same request id and timestamp) and no body, since Encore parsed it. The Worker signed a body
 * of `{"text":"typed"}`, which the request no longer carries.
 */
async function typedForwarded(options: TypedForwarded = {}): Promise<Request> {
  const path = options.path ?? "/app/notes?draft=1";
  const method = options.method ?? "POST";
  const scope = options.scope === undefined ? "scp_01j9z3k4m5n6p7q8r9s0t1v2wa" : options.scope;
  const host = options.host === undefined ? "app.acme.example" : options.host;
  const shared = {
    scope,
    product: "commerce",
    surface: "console",
    realm: "staff",
    requestId: options.requestId ?? `typed-${(next += 1)}`,
    timestamp: options.timestamp ?? Math.floor(Date.now() / 1000),
    method: options.signedMethod ?? method,
    path: options.signedPath ?? path,
  };
  const key = options.key ?? "next";
  const headers = new Headers({
    [EdgeHeader.Product]: shared.product,
    [EdgeHeader.Surface]: shared.surface,
    [EdgeHeader.Realm]: shared.realm,
    [EdgeHeader.RequestId]: shared.requestId,
    [EdgeHeader.Timestamp]: String(shared.timestamp),
    [EdgeHeader.Signature]: await signEdgeRequest(
      { ...shared, bodyHash: createHash("sha256").update('{"text":"typed"}').digest("hex") },
      key,
    ),
  });
  if (scope !== null) headers.set(EdgeHeader.Scope, scope);
  if (options.bodyOnly !== true) {
    if (host !== null) headers.set(EdgeHeader.Host, host);
    headers.set(
      EdgeHeader.HeaderSignature,
      await signEdgeHeaders({ ...shared, host: options.signedHost ?? host ?? "" }, key),
    );
  }
  const request = new Request(`http://encore${path}`, { method, headers });
  if (options.raw !== true) TYPED_EDGE_REQUESTS.add(request);
  return request;
}

describe("EdgeHeaderGuard, a typed call's header-only signature (STA-2946)", () => {
  it("lets through a typed POST signed over its headers, though its body is gone, and records its tenant", async () => {
    const request = await typedForwarded();
    await expect(guard().check(request)).resolves.toBeUndefined();
    expect(VERIFIED_EDGE_SCOPE.get(request)).toBe("scp_01j9z3k4m5n6p7q8r9s0t1v2wa");
    await expect(guard().check(await typedForwarded({ scope: null }))).resolves.toBeUndefined();
    await expect(guard().check(await typedForwarded({ key: "previous" }))).resolves.toBeUndefined();
  });

  it("refuses a forged header signature: an unknown key, or a host, path, method or tenant it does not cover", async () => {
    expect(await refuses(guard(), await typedForwarded({ key: "retired" }))).toBe(true);
    expect(await refuses(guard([]), await typedForwarded())).toBe(true);
    expect(await refuses(guard(), await typedForwarded({ signedHost: "other.acme.example" }))).toBe(
      true,
    );
    expect(await refuses(guard(), await typedForwarded({ signedPath: "/app/notes" }))).toBe(true);
    expect(await refuses(guard(), await typedForwarded({ signedMethod: "GET" }))).toBe(true);
    const moved = await typedForwarded();
    moved.headers.set(EdgeHeader.Scope, "scp_01j9z3k4m5n6p7q8r9s0t1v2zz");
    expect(await refuses(guard(), moved)).toBe(true);
    expect(VERIFIED_EDGE_SCOPE.has(moved)).toBe(false);
    const forged = await typedForwarded();
    forged.headers.set(EdgeHeader.HeaderSignature, "forged");
    expect(await refuses(guard(), forged)).toBe(true);
  });

  it("refuses a header signature without the signed host header", async () => {
    expect(await refuses(guard(), await typedForwarded({ host: null, signedHost: "" }))).toBe(true);
  });

  it("refuses a replayed typed request, on one instance and across a shared cache nonce store", async () => {
    const subject = guard();
    await subject.check(await typedForwarded({ requestId: "typed-replay" }));
    const replayed = await typedForwarded({ requestId: "typed-replay" });
    expect(await refuses(subject, replayed)).toBe(true);
    expect(VERIFIED_EDGE_SCOPE.has(replayed)).toBe(false);
    const shared = sharedCache();
    await guard(undefined, new CacheEdgeNonceStoreDriver(shared)).check(
      await typedForwarded({ requestId: "typed-captured" }),
    );
    expect(
      await refuses(
        guard(undefined, new CacheEdgeNonceStoreDriver(shared)),
        await typedForwarded({ requestId: "typed-captured" }),
      ),
    ).toBe(true);
  });

  it("refuses a stale or future typed request, and accepts one on the window's edge", async () => {
    vi.useFakeTimers({ now: new Date("2026-11-30T09:00:00.000Z"), toFake: ["Date"] });
    try {
      const now = Math.floor(Date.now() / 1000);
      expect(await refuses(guard(), await typedForwarded({ timestamp: now - 60 }))).toBe(false);
      expect(await refuses(guard(), await typedForwarded({ timestamp: now - 61 }))).toBe(true);
      expect(await refuses(guard(), await typedForwarded({ timestamp: now + 61 }))).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

  it("keeps raw mode on the body signature: a header-only signature counts for nothing there", async () => {
    // the same headers on a raw endpoint's request, whose body the Worker did not sign as sent
    const raw = await typedForwarded({ raw: true });
    const withBody = new Request("https://api.example.test/app/notes?draft=1", {
      method: "POST",
      headers: raw.headers,
      body: '{"text":"swapped"}',
    });
    expect(await refuses(guard(), withBody)).toBe(true);
    // and with the body the Worker signed, the body signature verifies as before
    const signedBody = new Request("https://api.example.test/app/notes?draft=1", {
      method: "POST",
      headers: (await typedForwarded({ raw: true })).headers,
      body: '{"text":"typed"}',
    });
    await expect(guard().check(signedBody)).resolves.toBeUndefined();
  });

  it("falls back to the body signature for a typed call the Worker signed without typed-route signing", async () => {
    // the body is gone, so a body signature over a body can never verify on a typed call
    expect(await refuses(guard(), await typedForwarded({ bodyOnly: true }))).toBe(true);
  });
});
