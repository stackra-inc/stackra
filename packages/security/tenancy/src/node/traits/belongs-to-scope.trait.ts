/**
 * Stackra file contract:
 * Purpose: `BelongsToScope`, the trait of a tenant-owned model whose rows belong to one scope node below the tenant (a
 *          branch, a store, a team): `scopePath`, the node's materialised `ltree` path, so a call acting at a branch
 *          reads, changes and hears only the rows of that branch and below (subtree isolation, STA-3980).
 * Boundary: adds the field only, beside `BelongsToTenant` (the tenant stays the one permissive policy, ADR 0347 d1).
 *           The column, its GiST index, its default and the restrictive policy are the partner macro's
 *           (`t.belongsToScope()`): the default fills a new row's path from the call's scope (`app.scope_path`), so a
 *           create need not set it, and the policy shows a call acting at a node only the rows at or below it, in the
 *           database, whatever the query. A row the platform writes outside a scope must set the path itself. A model
 *           with this trait lists `scopePath` in its `[OptionalProps]`, and adds `MovesWithScope` when its rows follow
 *           a moved node. Gen requires it, or `TenantWide`, on every tenant-owned model (`model_scope_missing`).
 * Runtime: node
 * Governing contract: ADR 0239 (amendment of 2026-12-09, STA-3980: subtree isolation is on by default); ADR 0347
 *                     (decisions 2 and 3); ADR 0327 (decisions 3 and 8); ADR 0321 (the trait inventory); ADR 0411
 *                     (subtree moves).
 */
import { createTrait } from "@stackra/model";
import type { Trait } from "@stackra/model";

/**
 * The scope-owned trait.
 *
 * @example
 * export class Shift extends Model.with(HasPublicId("shf"), BelongsToTenant, BelongsToScope) {
 *   [OptionalProps]?: "tenantId" | "scopePath";
 * }
 * // a call at platform.acme.cairo creates a shift with scope_path = platform.acme.cairo, and reads only Cairo's
 */
export const BelongsToScope: Trait<{ scopePath: string }> = createTrait(
  "belongs_to_scope",
  (base) =>
    class extends base {
      /** The `ltree` path of the scope node the row belongs to; filled from the call's scope by the column default. */
      // reason: the database default fills it on insert, and a loaded row carries its stored path
      scopePath!: string;
    },
);
