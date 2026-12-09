/**
 * Stackra file contract:
 * Purpose: unit tests of `checkEngineOutput`: a member's `stackra-encore/` files and its `encore.app` are one finding
 *          per member; gen's golden trees, a member of an existing Encore app and a host app's own app file are not.
 * Boundary: test only; pure.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0091 (amendment of 2026-12-09); STA-3916.
 */
import { describe, expect, it } from "@stackra/testing";

import { checkEngineOutput } from "#node/functions/check-engine-output.function";

describe("checkEngineOutput", () => {
  it("finds a member's engine services and app file, once per member", () => {
    const findings = checkEngineOutput([
      "services/shop/stackra.config.ts",
      "services/shop/encore.app",
      "services/shop/stackra-encore/shop/api.ts",
      "services/shop/stackra-encore/shop/migrations/0001_shop_0001_create.up.sql",
      "services/billing/stackra-encore/billing/api.ts",
    ]);
    expect(findings).toHaveLength(2);
    expect(findings[0]).toMatch(/^services\/shop: 3 engine file\(s\)/);
    expect(findings[1]).toMatch(/^services\/billing: 1 engine file\(s\)/);
  });

  it("passes a clean repository, gen's golden trees, a host app's members and its own app file", () => {
    expect(
      checkEngineOutput([
        "services/shop/stackra.config.ts",
        "services/shop/src/main.ts",
        "packages/developer/gen/__golden__/service/expected/.engine/services/shop/stackra-encore/shop/api.ts.golden",
        "packages/developer/gen/__golden__/service/expected/.engine/services/shop/encore.app.golden",
        // An existing Encore app (amendment of 2026-11-30): its own app file, and its member's committed output.
        "academy/encore.app",
        "academy/sales/stackra.config.ts",
        "academy/sales/stackra-encore/sales/api.ts",
      ]),
    ).toEqual([]);
  });
});
