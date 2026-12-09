/**
 * Stackra file contract:
 * Purpose: `BelongsToScopeMacro`, the partner macro of `BelongsToScope`: `t.belongsToScope()` writes the subtree
 *          column and its policy: `scope_path ltree not null` with a GiST index, defaulting to the call's scope path
 *          (`nullif(current_setting('app.scope_path', true), '')::ltree`), and the restrictive policy
 *          `pol_<table>_scope_path`, `scope_path` at or below one of `app.scope_paths`, so a call acting at a branch
 *          reads and writes only that branch's rows and the rows below it. `{ expand: true }` is the expand step that
 *          gives an existing table the column (nullable, with the default) and no policy yet; `{ contract: true }` is
 *          its contract step (NOT NULL, through ADR 0159's validated check with `safeNotNull: true`, and the policy),
 *          after a backfill wrote every row's path.
 * Boundary: a `Macro` (ADR 0159 as amended by ADR 0305), installed by name as `t.belongsToScope`, beside
 *           `t.belongsToTenant()`: the tenant equality stays the table's one permissive policy, and this is the
 *           restrictive layer of ADR 0347 (d2, d3), generated through `Blueprint.rowLevelSecurity`, never hand-written.
 *           A session with no scope path set (a platform or own-tenant call with no scope) is not narrowed, so the
 *           tenant policy alone decides it. The path setting is written only by the isolation drivers (ADR 0495 d3).
 * Runtime: node
 * Governing contract: ADR 0239 (amendment of 2026-12-09, STA-3980: subtree isolation on by default); ADR 0347
 *                     (decisions 2 and 3); ADR 0327 (decisions 3 and 8); ADR 0159 as amended by ADR 0305 (macros); ADR
 *                     0231 (policy name `pol_<table>_<column>`).
 */
import "#node/types/belongs-to-scope-blueprint.type";

import { Macro } from "@stackra/database";
import type { Blueprint, ColumnGroup } from "@stackra/database";

import { SCOPE_PATH_SETTING } from "#node/constants/scope-path-setting.constant";
import { SCOPE_PATHS_SETTING } from "#node/constants/scope-paths-setting.constant";

/** The restrictive subtree policy: rows at or below a granted path, no narrowing with none granted. */
const SUBTREE = { setting: SCOPE_PATHS_SETTING, match: "ancestor", restrictive: true } as const;

/**
 * The subtree column and policy.
 *
 * @example
 * schema.create("shifts", (t: Blueprint) => {
 *   t.hasPublicId("shf");
 *   t.belongsToTenant();
 *   t.belongsToScope();
 *   t.timestamps();
 * });
 */
export class BelongsToScopeMacro extends Macro {
  /**
   * Writes the column and the policy on `t`.
   *
   * @param t - the blueprint of the scope-owned table.
   * @param options - `expand: true` for the column alone on an existing table; `contract: true` for its contract
   *                  step; `safeNotNull: true` with `contract` for NOT NULL through a validated check.
   * @returns the scope path column; none for the contract step, which changes the existing one.
   * @throws TypeError for `contract` with `expand`, or `safeNotNull` without `contract`.
   */
  apply(
    t: Blueprint,
    options: {
      readonly expand?: boolean;
      readonly contract?: boolean;
      readonly safeNotNull?: boolean;
    } = {},
  ): ColumnGroup {
    if (options.safeNotNull === true && options.contract !== true)
      throw new TypeError(
        "t.belongsToScope({ safeNotNull: true }) is the contract step's NOT NULL: pass contract: true",
      );
    if (options.contract === true) {
      if (options.expand === true)
        throw new TypeError("t.belongsToScope({ contract: true }) does not take expand");
      t.change("scope_path").notNull({ safe: options.safeNotNull === true });
      t.rowLevelSecurity("scope_path", SUBTREE);
      return t.group();
    }
    const column = t.scopePath().defaultSetting(SCOPE_PATH_SETTING);
    // The expand step adds no policy: the rows have no path until the backfill, and the policy would hide them.
    if (options.expand === true)
      return t.group(
        column
          .nullable()
          .comment(
            "The scope node the row belongs to (its ltree path), filled from the call's scope; null on an older row until backfilled.",
          ),
      );
    t.rowLevelSecurity("scope_path", SUBTREE);
    return t.group(
      column
        .notNull()
        .comment(
          "The scope node the row belongs to (its ltree path), filled from the call's scope, never from input.",
        ),
    );
  }
}
