/**
 * Stackra file contract:
 * Purpose: unit tests of the `durable_object` cache's routing: `entryRoute` keeps a key's namespace and first two
 *          segments, so a key and every key it covers share one route; `coversOneRoute` is true exactly when a prefix
 *          has two segments or more; and `shardOf` is the pinned FNV-1a hash, so a release never moves stored routes.
 * Boundary: test only; pure functions.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0542 (decisions 4 and 5); ADR 0150 (decision 2).
 */
import { describe, expect, it } from "@stackra/testing";

import { coversKey } from "#core/functions/covers-key.function";
import { coversOneRoute } from "#worker/functions/covers-one-route.function";
import { entryRoute } from "#worker/functions/entry-route.function";
import { shardOf } from "#worker/functions/shard-of.function";

describe(entryRoute, () => {
  it("keeps the namespace and the first two segments", () => {
    expect(entryRoute("shop/Product:prd_1:en")).toBe("shop/Product:prd_1");
    expect(entryRoute("shop/Product:prd_1")).toBe("shop/Product:prd_1");
    expect(entryRoute("shop/Product")).toBe("shop/Product");
    expect(entryRoute("/Product:prd_1:en:x")).toBe("/Product:prd_1");
    expect(entryRoute("scp%2Fa/~subject:usr_1")).toBe("scp%2Fa/~subject:usr_1");
  });

  it("gives a key and every key it covers one route", () => {
    const parent = "shop/Product:prd_1";
    for (const key of ["shop/Product:prd_1", "shop/Product:prd_1:en", "shop/Product:prd_1:en:v2"]) {
      expect(coversKey(parent, key)).toBe(true);
      expect(entryRoute(key)).toBe(entryRoute(parent));
    }
  });
});

describe(coversOneRoute, () => {
  it("is true for a prefix of two segments or more, false for a model or a namespace", () => {
    expect(coversOneRoute("shop/Product:prd_1")).toBe(true);
    expect(coversOneRoute("shop/Product:prd_1:en")).toBe(true);
    expect(coversOneRoute("shop/Product")).toBe(false);
    expect(coversOneRoute("shop/")).toBe(false);
  });
});

describe(shardOf, () => {
  it("is the pinned FNV-1a 32-bit hash modulo the count, inside the count", () => {
    expect(shardOf("", 1_000_000_007)).toBe(2_166_136_261 % 1_000_000_007);
    expect(shardOf("a", 1_000_000_007)).toBe(3_826_002_220 % 1_000_000_007);
    for (let index = 0; index < 100; index += 1) expect(shardOf(`k${index}`, 5)).toBeLessThan(5);
    expect(() => shardOf("k", 0)).toThrow(RangeError);
  });
});
