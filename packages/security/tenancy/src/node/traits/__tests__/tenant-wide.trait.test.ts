/**
 * Stackra file contract:
 * Purpose: unit tests of `TenantWide`: the opt-out marker is named `tenant_wide` in the registry, adds no field and
 *          composes with `BelongsToTenant`.
 * Boundary: test only; no database.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0321; ADR 0239 (amendment of 2026-12-09, STA-3980).
 */
import { HasPublicId, Model, traitsOf } from "@stackra/model";
import { describe, expect, it } from "@stackra/testing";

import { BelongsToTenant } from "#node/traits/belongs-to-tenant.trait";
import { TenantWide } from "#node/traits/tenant-wide.trait";

/** A tenant-wide model: every store sells the same catalogue. */
class Product extends Model.with(HasPublicId("prd"), BelongsToTenant, TenantWide) {}

describe("TenantWide", () => {
  it("is a marker recorded after the tenant trait", () => {
    expect(TenantWide.traitName).toBe("tenant_wide");
    expect(traitsOf(Product).map((trait) => trait.name)).toEqual([
      "has_public_id",
      "belongs_to_tenant",
      "tenant_wide",
    ]);
    expect(Object.keys(new Product())).not.toContain("scopePath");
  });
});
