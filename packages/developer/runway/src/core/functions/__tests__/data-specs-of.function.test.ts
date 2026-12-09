/**
 * Stackra file contract:
 * Purpose: unit tests of `dataSpecsOf`' vault root (STA-3858): the logins go to the vault environment it is given
 *          (`prod` for `production`, as `vaultLayoutOf` maps it and `runway vault ensure` makes the folders), and to the
 *          runway environment's own name when none is given; the database, its roles and its comment keep the runway
 *          environment, since the vault's names do not rename the databases.
 * Boundary: test only; pure.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0544 (decisions 6 and 7); ADR 0525 (amendment of 2026-12-09);
 *                     STA-3858.
 */
import { describe, expect, it } from "@stackra/testing";

import { euMain, payMain } from "#core/functions/__tests__/fixtures/data-eu-main.fixture";
import { dataSpecsOf } from "#core/functions/data-specs-of.function";

describe("dataSpecsOf vault root", () => {
  it("writes to the runway environment's own name when no vault environment is given", () => {
    expect(dataSpecsOf(euMain(), payMain(), "production").vault).toEqual({
      project: "pay-prod",
      environment: "production",
      path: "/runtime/data/main-db",
    });
  });

  it("writes to the vault environment it is given, and renames nothing else", () => {
    const specs = dataSpecsOf(euMain(), payMain(), "production", "prod");
    expect(specs.vault).toEqual({
      project: "pay-prod",
      environment: "prod",
      path: "/runtime/data/main-db",
    });
    expect(specs.database.database).toBe("pay_production");
    expect(specs.database.environment).toBe("production");
  });
});
