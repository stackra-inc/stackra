/**
 * Stackra file contract:
 * Purpose: tests of the licence cache's revocation path (STA-3976 F4): `cachedLicenceCheck.forget` drops the cached
 *          answers of the named token hashes, and the licence API drops a licence's tokens after a change, so a revoked
 *          token stops reading at once in the data centre that served the call instead of after the cache's max-age.
 * Boundary: test only; D1 is node:sqlite with the real migrations and the real `D1LicenceCheck`, the edge cache in
 *           memory.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0453 (decisions 13 and 14, as amended 2026-12-09).
 */
import type { RegistryLicence } from "@stackra/licensing/contracts";

import {
  activeLicence,
  MemoryEdgeCache,
  MemoryLicenceCheck,
} from "#src/__tests__/fixtures/memory-bindings.fixture";
import { createTestRegistry, HOST, PRO_CLAIMS } from "#src/__tests__/fixtures/registry.fixture";
import { cachedLicenceCheck } from "#src/access/cached-licence-check";
import { sha256Hex } from "#src/bytes/sha256-hex";
import { handleRequest } from "#src/http/handle-request";
import { D1LicenceCheck } from "#src/licence/d1-licence-check";

const ISSUER = "stki_test-issuer-token";

describe("cachedLicenceCheck.forget", () => {
  it("drops the cached answer of a token hash", async () => {
    const inner = new MemoryLicenceCheck();
    inner.licences.set("stkl_good", activeLicence());
    const cache = new MemoryEdgeCache();
    const check = cachedLicenceCheck(inner, cache, 15);
    await check.check("stkl_good");
    expect(cache.entries.size).toBe(1);
    await check.forget?.([await sha256Hex("stkl_good")]);
    expect(cache.entries.size).toBe(0);
    await check.check("stkl_good");
    expect(inner.calls).toHaveLength(2);
  });
});

describe("licence API and the cache", () => {
  it("stops a revoked licence's token at once in this data centre", async () => {
    const registry = await createTestRegistry();
    registry.sqlite
      .prepare("INSERT INTO issuer_tokens (hash, label, created_at) VALUES (?, 'os-billing', ?)")
      .run(await sha256Hex(ISSUER), "2026-10-27T00:00:00.000Z");
    const cache = new MemoryEdgeCache();
    const deps = {
      ...registry.deps,
      licences: cachedLicenceCheck(new D1LicenceCheck(registry.db), cache, 15),
    };
    expect(
      (
        await registry.publish(
          {
            name: "@stackra-pro/sync",
            version: "0.1.0",
            license: "SEE LICENSE IN LICENSE",
            description: "Sync",
          },
          {
            files: { LICENSE: "commercial", "dist/index.mjs": "export {};" },
            repository: "stackra-inc/stackra-pro",
            claims: PRO_CLAIMS,
          },
        )
      ).status,
    ).toBe(201);
    const send = (method: string, path: string, token: string, body?: unknown) =>
      handleRequest(
        new Request(`https://${HOST}${path}`, {
          method,
          headers: {
            authorization: `Bearer ${token}`,
            ...(method === "GET" ? {} : { "idempotency-key": crypto.randomUUID() }),
          },
          ...(body === undefined ? {} : { body: JSON.stringify(body) }),
        }),
        deps,
      );
    const issued = (await (
      await send("POST", "/-/stackra/v1/licences", ISSUER, {
        holderRef: "acc_01",
        grants: [{ scope: "@stackra-pro", names: ["@stackra-pro/sync"] }],
        notBefore: null,
        expiresAt: "2027-10-27T00:00:00.000Z",
        tokenLabel: "ci",
      })
    ).json()) as RegistryLicence;
    const token = issued.issuedToken ?? "";
    expect((await send("GET", "/@stackra-pro/sync", token)).status).toBe(200);
    expect(cache.entries.size).toBe(1);
    expect((await send("POST", `/-/stackra/v1/licences/${issued.id}/revoke`, ISSUER)).status).toBe(
      200,
    );
    // Without the forget, the cached "active" answer would read for another REGISTRY_TOKEN_CACHE_SECONDS.
    expect(cache.entries.size).toBe(0);
    expect((await send("GET", "/@stackra-pro/sync", token)).status).toBe(403);
  });
});
