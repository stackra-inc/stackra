/**
 * Stackra file contract:
 * Purpose: unit tests of `emitEncoreCache` and `usesEncoreCache`: a service gets `stackra-encore/<member>/cache.ts`
 *          only when runway selects `config.cache.driver: encore` for some environment; the file declares one
 *          `CacheCluster` (`allkeys-lru`, or the policy an adopted cluster states, `noeviction` included; or
 *          `CacheCluster.named` for one the app declares elsewhere) and the entries `StringKeyspace` and sets `StringSetKeyspace` under the names
 *          the manifest's `encore` section records (derived `<member>-cache` and `<member>/cache-*\/:key`, or adopted),
 *          and hands `provideEncoreCache` closures that call each keyspace's own method; a package gets none.
 * Boundary: test only; runs on the billing IR fixture and the manifest built from it.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0150; ADR 0124; STA-2935.
 */
import { describe, expect, it } from "@stackra/testing";

import { buildManifest } from "#core/functions/build-manifest.function";
import { emitEncoreCache } from "#core/functions/emit-encore-cache.function";
import { usesEncoreCache } from "#core/functions/uses-encore-cache.function";
import type { MemberIR } from "#core/types/member-ir.type";
import { BILLING_IR } from "#core/__tests__/fixtures/billing-ir.fixture";
import { LOYALTY_KIT_IR } from "#core/__tests__/fixtures/loyalty-kit-ir.fixture";

/** The billing service with runway selecting `driver` for the cache in production. */
function billing(driver: string, encore?: MemberIR["encore"]): MemberIR {
  return {
    ...BILLING_IR,
    runwayConfig: { staging: { cache: { driver: "memory" } }, production: { cache: { driver } } },
    ...(encore === undefined ? {} : { encore }),
  };
}

/** The cache file of `ir`, over the manifest built from it. */
function cacheOf(ir: MemberIR): string | undefined {
  return emitEncoreCache(ir, buildManifest(ir).manifest)?.content;
}

describe("usesEncoreCache", () => {
  it("is true only when runway selects the encore cache driver for some environment of a service", () => {
    expect(usesEncoreCache(billing("encore"))).toBe(true);
    expect(usesEncoreCache(billing("valkey"))).toBe(false);
    expect(usesEncoreCache(BILLING_IR)).toBe(false);
    expect(
      usesEncoreCache({
        ...LOYALTY_KIT_IR,
        runwayConfig: { production: { cache: { driver: "encore" } } },
      }),
    ).toBe(false);
  });
});

describe("emitEncoreCache", () => {
  it("writes nothing for a service on another cache driver", () => {
    expect(cacheOf(billing("valkey"))).toBeUndefined();
    expect(cacheOf(BILLING_IR)).toBeUndefined();
  });

  it("declares the cluster and both keyspaces under their derived names", () => {
    const ir = billing("encore");
    const file = emitEncoreCache(ir, buildManifest(ir).manifest);
    expect(file?.path).toBe("stackra-encore/billing/cache.ts");
    expect(file?.content).toContain('import { provideEncoreCache } from "@stackra/cache/node";');
    expect(file?.content).toContain(
      'export const cacheCluster = new CacheCluster("billing-cache", { evictionPolicy: "allkeys-lru" });',
    );
    expect(file?.content).toContain(
      'const entries = new StringKeyspace<string>(cacheCluster, { keyPattern: "billing/cache-entries/:key" });',
    );
    expect(file?.content).toContain(
      'const sets = new StringSetKeyspace<string>(cacheCluster, { keyPattern: "billing/cache-sets/:key" });',
    );
  });

  it("hands provideEncoreCache closures over each keyspace's own methods, CacheKeyExists answered as false", () => {
    const content = cacheOf(billing("encore")) ?? "";
    expect(content).toContain("  get: (key) => entries.get(key),");
    expect(content).toContain("entries.set(key, text, { expiry: expireIn(milliseconds) })");
    expect(content).toContain(
      "await entries.setIfNotExists(key, text, { expiry: expireIn(milliseconds) });",
    );
    expect(content).toContain("if (error instanceof CacheKeyExists) return false;");
    expect(content).toContain(
      "await sets.with({ expiry: expireIn(milliseconds) }).add(set, member);",
    );
    expect(content).toContain("  setItems: (set) => sets.items(set),");
    expect(content).toContain("await sets.remove(set, ...members);");
    expect(content).toContain("await sets.delete(set);");
  });

  it("hands its calls under the member key, and never declares a keyspace the app declares itself (STA-2949)", () => {
    const content =
      cacheOf(
        billing("encore", {
          cluster: { name: "academorix", declared: "elsewhere" },
          keyspaces: {
            signup: {
              name: "billing/signup/:bucket/:key/:window",
              cluster: "academorix-strict",
              declared: "elsewhere",
            },
          },
        }),
      ) ?? "";
    expect(content).toContain('provideEncoreCache("billing", {');
    expect(content).toContain('export const cacheCluster = CacheCluster.named("academorix");');
    expect(content).not.toContain("billing/signup");
    expect(content).not.toContain("academorix-strict");
    expect(content.match(/Keyspace</g)).toHaveLength(2);
  });

  it("uses the names adopted from an existing app", () => {
    const content =
      cacheOf(
        billing("encore", {
          cluster: { name: "academorix", evictionPolicy: "allkeys-lru" },
          keyspaces: { "cache.entries": "billing/entries/:key", "cache.sets": "billing/sets/:key" },
        }),
      ) ?? "";
    expect(content).toContain('new CacheCluster("academorix", { evictionPolicy: "allkeys-lru" })');
    expect(content).toContain('{ keyPattern: "billing/entries/:key" }');
    expect(content).toContain('{ keyPattern: "billing/sets/:key" }');
  });

  it("declares an adopted noeviction cluster as noeviction, never as a cache", () => {
    const content =
      cacheOf(
        billing("encore", { cluster: { name: "academorix-strict", evictionPolicy: "noeviction" } }),
      ) ?? "";
    expect(content).toContain(
      'export const cacheCluster = new CacheCluster("academorix-strict", { evictionPolicy: "noeviction" });',
    );
    expect(content).not.toContain("allkeys-lru");
  });

  it("references a cluster the app declares elsewhere with CacheCluster.named, never re-declaring it", () => {
    const content =
      cacheOf(billing("encore", { cluster: { name: "academorix", declared: "elsewhere" } })) ?? "";
    expect(content).toContain('export const cacheCluster = CacheCluster.named("academorix");');
    expect(content).not.toContain("new CacheCluster(");
    expect(content).not.toContain("evictionPolicy");
  });
});
