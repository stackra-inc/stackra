/**
 * Stackra file contract:
 * Purpose: unit and type tests of `BelongsToScope`: the trait is named `belongs_to_scope` in the registry, composes
 *          with `BelongsToTenant`, and `scopePath` is typed as a string the column default fills (unset on a new row
 *          in memory).
 * Boundary: test only; no database.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0321; ADR 0239 (amendment of 2026-12-09, STA-3980).
 */
import { HasPublicId, Model, traitsOf } from "@stackra/model";
import { describe, expect, expectTypeOf, it } from "@stackra/testing";

import { BelongsToScope } from "#node/traits/belongs-to-scope.trait";
import { BelongsToTenant } from "#node/traits/belongs-to-tenant.trait";

/** A branch-owned model. */
class Shift extends Model.with(HasPublicId("shf"), BelongsToTenant, BelongsToScope) {}

describe("BelongsToScope", () => {
  it("is recorded in the trait registry beside the tenant trait", () => {
    expect(BelongsToScope.traitName).toBe("belongs_to_scope");
    expect(traitsOf(Shift).map((trait) => trait.name)).toEqual([
      "has_public_id",
      "belongs_to_tenant",
      "belongs_to_scope",
    ]);
  });

  it("leaves the path to the column default", () => {
    expect(new Shift().scopePath).toBeUndefined();
    expectTypeOf<Shift["scopePath"]>().toEqualTypeOf<string>();
  });
});
