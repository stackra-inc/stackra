/**
 * Stackra file contract:
 * Purpose: `SCOPE_PATH_TABLES`, tenancy's registry tables, which hold one row per tenant scope node (the tenants
 *          themselves), not rows a tenant owns, and so carry the node's `scope_path` under the ancestor policy
 *          instead of the owner column (the policy reads `SCOPE_PATH_SETTING`).
 *          `assertRowSecurity` holds each listed table to that declared rule instead of exempting it: row-level
 *          security enabled and forced, exactly one permissive policy that is the
 *          `Blueprint.rowLevelSecurity("scope_path", { match: "ancestor" })` shape, and a probe as the service role
 *          that sees no row with no granted path, only its own path's row with one, and cannot move its row to another
 *          path.
 * Boundary: data only, keyed by the schema-qualified table, named one by one, each with the reason its migration and
 *           ADR give. A row is added only for a table that holds tenants themselves; a table whose rows a tenant owns
 *           takes the owner column (`t.belongsToTenant()`), and an unlisted ancestor `scope_path` table stays a gap
 *           awaiting its contract step. A listed table is never also a platform table. `scope.scope_nodes` has the
 *           same policy but stays a `PLATFORM_TABLES` row, as ADR 0239's 2026-11-07 amendment (item 2) decided.
 * Runtime: node
 * Governing contract: ADR 0541 (decisions 2 and 6; 2026-12-09 amendment: the registry tables' audit); ADR 0327
 *                     (decisions 3 and 9); ADR 0347 (decision 5: the catalogue audit).
 */

/** Registry table to the reason it holds `scope_path` under the ancestor policy instead of the owner column. */
export const SCOPE_PATH_TABLES: ReadonlyMap<string, string> = new Map([
  [
    "tenancy.tenants",
    "tenancy.0004: the tenant directory, one row per tenant scope node; it holds tenants, not tenant-owned rows (ADR 0541 decision 2)",
  ],
  [
    "tenancy.placed_tenants",
    "tenancy.0008: each tenant's fixed region and cell, one row per tenant scope node (ADR 0541 decision 2, second slice)",
  ],
]);
