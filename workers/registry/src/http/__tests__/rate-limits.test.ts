/**
 * Stackra file contract:
 * Purpose: tests of the registry's rate limits and bounded anonymous unpacking (STA-3976 F5): `clientKey` (IPv4,
 *          IPv6 by /64, none), the read and write budgets of `handleRequest` (429 with `Retry-After`, separate
 *          budgets), the unpack budget and the remembered "no cover" of the cover route, and a Worker without its
 *          rate limiting bindings refusing to serve.
 * Boundary: test only; D1 is node:sqlite with the real migrations, everything else in memory.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0453 (decision 19, as amended 2026-12-09).
 */
import { generateKeyPairSync } from "node:crypto";

import {
  MemoryEdgeCache,
  MemoryKv,
  MemoryR2,
  MemoryRateLimiter,
} from "#src/__tests__/fixtures/memory-bindings.fixture";
import { createTestRegistry, ENV_VARS, HOST } from "#src/__tests__/fixtures/registry.fixture";
import { sqliteD1 } from "#src/__tests__/fixtures/sqlite-d1.fixture";
import { clientKey } from "#src/http/client-key";
import { handleRequest } from "#src/http/handle-request";
import { serveRegistry } from "#src/http/serve-registry";
import type { RegistryEnv } from "#src/interfaces/registry-env.interface";

/** A request from one client address. */
const from = (address: string | null, path = "/-/ping", method = "GET"): Request =>
  new Request(`https://${HOST}${path}`, {
    method,
    headers: address === null ? {} : { "cf-connecting-ip": address },
  });

describe("clientKey", () => {
  it("keys IPv4 by address and IPv6 by its /64", () => {
    expect(clientKey(from("203.0.113.7"))).toBe("ip4:203.0.113.7");
    expect(clientKey(from("2001:db8:1:2:3:4:5:6"))).toBe("ip6:2001:db8:1:2::/64");
    expect(clientKey(from("2001:DB8:0001:0002:ffff::1"))).toBe("ip6:2001:db8:1:2::/64");
    expect(clientKey(from("2001:db8::1"))).toBe("ip6:2001:db8:0:0::/64");
    expect(clientKey(from(null))).toBe("unknown");
  });
});

describe("handleRequest rate limits", () => {
  it("answers 429 with Retry-After once a client's read budget is spent, and keeps writes separate", async () => {
    const registry = await createTestRegistry();
    const deps = {
      ...registry.deps,
      limits: { ...registry.deps.limits, read: new MemoryRateLimiter(2) },
    };
    expect((await handleRequest(from("203.0.113.7"), deps)).status).toBe(200);
    expect((await handleRequest(from("203.0.113.7"), deps)).status).toBe(200);
    const limited = await handleRequest(from("203.0.113.7"), deps);
    expect(limited.status).toBe(429);
    expect(limited.headers.get("retry-after")).toBe("60");
    // Another address has its own budget, and a write is counted against the write budget.
    expect((await handleRequest(from("198.51.100.1"), deps)).status).toBe(200);
    expect(
      (await handleRequest(from("203.0.113.7", "/-/stackra/v1/licences", "POST"), deps)).status,
    ).toBe(401);
  });
});

describe("cover route unpacking", () => {
  const ICON = {
    name: "@stackra/queue",
    version: "0.1.0",
    license: "MIT",
    description: "Jobs",
    stackra: { kind: "package", category: "runtime", icon: "assets/missing.svg" },
  };

  it("unpacks a version once for a missing cover, then answers from KV", async () => {
    const registry = await createTestRegistry();
    expect((await registry.publish(ICON)).status).toBe(201);
    const path = "/-/stackra/v1/cover/@stackra/queue/0.1.0";
    expect((await registry.request(path)).status).toBe(404);
    await Promise.all(registry.deferred);
    const gets = () =>
      registry.tarballs.calls.filter(
        (call) => call.method === "get" && String(call.args[0]).endsWith(".tgz"),
      );
    expect(gets()).toHaveLength(1);
    expect((await registry.request(path)).status).toBe(404);
    expect(gets()).toHaveLength(1);
  });

  it("answers 429 before unpacking when the client's unpack budget is spent", async () => {
    const registry = await createTestRegistry();
    expect((await registry.publish(ICON)).status).toBe(201);
    const deps = {
      ...registry.deps,
      limits: { ...registry.deps.limits, unpack: new MemoryRateLimiter(0) },
    };
    registry.tarballs.calls.length = 0;
    const response = await handleRequest(
      from("203.0.113.7", "/-/stackra/v1/cover/@stackra/queue/0.1.0"),
      deps,
    );
    expect(response.status).toBe(429);
    // The kept-cover lookup may run; the tarball itself is never read.
    expect(
      registry.tarballs.calls.some(
        (call) => call.method === "get" && String(call.args[0]).endsWith(".tgz"),
      ),
    ).toBe(false);
  });
});

describe("serveRegistry without rate limiting bindings", () => {
  it("fails closed with registry_misconfigured", async () => {
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    const env = {
      DB: sqliteD1().db,
      TARBALLS: new MemoryR2(),
      CACHE: new MemoryKv(),
      // A real key, so the failure is the missing binding and not the key.
      REGISTRY_SIGNING_KEY: generateKeyPairSync("ec", { namedCurve: "P-256" })
        .privateKey.export({ type: "pkcs8", format: "pem" })
        .toString(),
      ...ENV_VARS,
    } as unknown as RegistryEnv;
    const response = await serveRegistry(
      from(null),
      env,
      { waitUntil: () => {} },
      new MemoryEdgeCache(),
    );
    expect(response.status).toBe(503);
    expect(logged).toHaveBeenCalledWith(
      "stackra-registry",
      "RangeError: the READ_LIMIT rate limiting binding is not set",
    );
    logged.mockRestore();
  });
});
