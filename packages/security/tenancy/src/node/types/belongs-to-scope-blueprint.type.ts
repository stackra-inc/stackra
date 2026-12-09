/**
 * Stackra file contract:
 * Purpose: the `Blueprint` member of `BelongsToScopeMacro`, so a migration's `t.belongsToScope()` typechecks.
 * Boundary: a module augmentation only; the stand-in for the merge gen writes from each `*.macro.ts` a member hosts
 *           (`declare module "@stackra/database" { interface Blueprint { ... } }`, ADR 0159 as amended by ADR 0305).
 *           `BelongsToScopeMacro` imports this file so the augmentation travels with the macro.
 * Runtime: node
 * Governing contract: ADR 0159 as amended by ADR 0305 (macros merge into `Blueprint`); ADR 0239 (amendment of
 *                     2026-12-09, STA-3980).
 */
import type { ColumnGroup } from "@stackra/database";

declare module "@stackra/database" {
  interface Blueprint {
    /**
     * The `BelongsToScope` trait's column on a table being created: `scope_path ltree not null` with its GiST index,
     * defaulting to the call's scope (`app.scope_path`), and the restrictive policy `pol_<table>_scope_path`, which
     * narrows the tenant policy to the rows at or below the call's granted paths (`app.scope_paths`); a call with no
     * scope is not narrowed. With `expand: true`, the expand step of an existing table: the nullable column with its
     * default and no policy. With `contract: true`, that step: the column NOT NULL (through a validated check with
     * `safeNotNull: true`) and the restrictive policy.
     */
    belongsToScope: (options?: {
      readonly expand?: boolean;
      readonly contract?: boolean;
      readonly safeNotNull?: boolean;
    }) => ColumnGroup;
  }
}
