/**
 * Stackra file contract:
 * Purpose: `TenantDraft`, what `TenantDirectory.create` needs to make a tenant: its name and, optionally, the scope
 *          node it sits under.
 * Boundary: a type only; the directory mints the id and the creation time. A driver that keeps no scope tree (the
 *           `memory` one) ignores `parent`.
 * Runtime: isomorphic
 * Governing contract: STA-1731 spec FR-001; ADR 0172; ADR 0541 (decision 2).
 */
import type { ScopeRef } from "@stackra/contracts";

/** A tenant to create. */
export interface TenantDraft {
  /** Its display name. */
  readonly name: string;

  /**
   * The node the tenant sits under: a parent tenant, or a node at a level that takes tenants. When absent, the
   * `postgres` directory takes the one such node above every tenant, and refuses when there are none or several.
   */
  readonly parent?: ScopeRef;
}
