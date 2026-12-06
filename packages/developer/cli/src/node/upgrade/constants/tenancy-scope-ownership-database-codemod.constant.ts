/**
 * Stackra file contract:
 * Purpose: `TENANCY_SCOPE_OWNERSHIP_DATABASE_CODEMOD`, 0.34.0: `TenantScopeOwnershipDriver`'s constructor requires the `Database`.
 * Boundary: data only; a note with the manual step (`stackra gen` runs last in every upgrade).
 * Runtime: node
 * Governing contract: ADR 0199 (decision 2); ADR 0013 (decision 5); STA-145; changeset scope-ownership-reads-tree-at-root (80130cb).
 */
import type { UpgradeCodemod } from "#node/upgrade/types/upgrade-codemod.type";

/** TenantScopeOwnershipDriver takes the Database. */
export const TENANCY_SCOPE_OWNERSHIP_DATABASE_CODEMOD: UpgradeCodemod = {
  id: "tenancy-scope-ownership-database",
  version: "0.34.0",
  title: "TenantScopeOwnershipDriver's constructor requires the Database",
  note: "TenantScopeOwnershipDriver reads the scope tree from the root of the scope's path, so its constructor is new TenantScopeOwnershipDriver(tree, database), with the member's connected Database. Change a hand-built driver to pass it, and make sure the member binds a Database. stackra gen rewrites the generated wiring; stale wiring fails closed for every tenant actor, so inbox receipts, approvals and automation releases from tenant actors fail until it is regenerated.",
  source: "80130cb, STA-1717",
};
