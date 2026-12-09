/**
 * Stackra file contract:
 * Purpose: `TenantWide`, the documented opt-out of subtree isolation: the marker of a tenant-owned model whose rows
 *          belong to the whole tenant, not to one branch (the tenant's settings, its billing account, its catalogue
 *          shared by every store), so every call in the tenant, at any node, reads all of them.
 * Boundary: a marker in the trait registry; it adds no field and no column, and changes no policy: the tenant equality
 *           of `BelongsToTenant` still isolates the rows between tenants. It answers gen's `model_scope_missing`, which
 *           refuses a tenant-owned model that declares neither `BelongsToScope` nor this, so choosing tenant-wide is a
 *           reviewed line in the model, never a default. A model that has a branch in its data must not take it.
 * Runtime: node
 * Governing contract: ADR 0239 (amendment of 2026-12-09, STA-3980: subtree isolation is on by default, `TenantWide`
 *                     is the opt-out); ADR 0321 (the trait inventory).
 */
import { createTrait } from "@stackra/model";
import type { Trait } from "@stackra/model";

/**
 * The tenant-wide marker.
 *
 * @example
 * // every store of the tenant sells the same catalogue
 * export class Product extends Model.with(HasPublicId("prd"), BelongsToTenant, TenantWide) {}
 */
export const TenantWide: Trait = createTrait("tenant_wide", (base) => class extends base {});
