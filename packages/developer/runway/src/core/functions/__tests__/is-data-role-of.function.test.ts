/**
 * Stackra file contract:
 * Purpose: unit tests of `isDataRoleOf` (ADR 0544 decision 9): the owner, every login group and its `_a`/`_b`
 *          alternates of a database are its roles; a role of another database whose live name starts with this one's
 *          (`pay_production` and `pay_production_eu`, both from the default `{database}_{environment}` template) and
 *          any role of another shape are not.
 * Boundary: test only; pure.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0544 (decision 9; proposed, STA-3616).
 */
import { describe, expect, it } from "@stackra/testing";

import { isDataRoleOf } from "#core/functions/is-data-role-of.function";

describe("isDataRoleOf", () => {
  it("accepts the owner, each group and each alternate", () => {
    for (const role of [
      "pay_production_owner",
      "pay_production_migrator",
      "pay_production_app_a",
      "pay_production_hd_b",
      "pay_production_ro",
      "pay_production_analytics_a",
    ])
      expect(isDataRoleOf("pay_production", role)).toBe(true);
  });

  it("refuses another database's roles that share the name prefix", () => {
    for (const role of [
      "pay_production_eu_owner",
      "pay_production_eu_app_a",
      "pay_production_eu_ro",
    ])
      expect(isDataRoleOf("pay_production", role)).toBe(false);
  });

  it("refuses names of any other shape", () => {
    for (const role of [
      "pay_production",
      "pay_production_owner_a",
      "pay_production_app_c",
      "pay_production_admin",
      "dbrole_readwrite",
      "pay_staging_app_a",
    ])
      expect(isDataRoleOf("pay_production", role)).toBe(false);
  });
});
