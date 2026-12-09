/**
 * Stackra file contract:
 * Purpose: unit tests of `isEngineOutput`: the engine's app file, its generated services (their migration copies
 *          included) and the wiring suite with its config are engine output; the runtime entry, gen modules, the
 *          committed contracts and the compiled migration stream are the member's.
 * Boundary: test only; pure.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0091 (amendment of 2026-12-09); STA-3916.
 */
import { describe, expect, it } from "@stackra/testing";

import { isEngineOutput } from "#core/functions/is-engine-output.function";

describe("isEngineOutput", () => {
  it("is true for the engine tree's files", () => {
    for (const path of [
      "encore.app",
      "stackra-encore/shop/api.ts",
      "stackra-encore/shop/encore.service.ts",
      "stackra-encore/shop/migrations/0001_shop_0001_create_orders.up.sql",
      ".stackra/tests/encore-wiring.test.ts",
      ".stackra/vitest.wiring.config.ts",
    ])
      expect(isEngineOutput(path), path).toBe(true);
  });

  it("is false for the member's own output and contracts", () => {
    for (const path of [
      ".stackra/entry/server.ts",
      ".stackra/gen/boot.ts",
      ".stackra/gen/encore-sqldb.d.ts",
      ".stackra/migrations/0001_shop_0001_create_orders.up.sql",
      ".stackra/vitest.config.ts",
      "stackra.manifest.json",
      "openapi.json",
      "stackra-encore",
      "src/stackra-encore/x.ts",
    ])
      expect(isEngineOutput(path), path).toBe(false);
  });
});
