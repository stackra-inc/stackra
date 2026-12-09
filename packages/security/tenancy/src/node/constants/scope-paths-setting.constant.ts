/**
 * Stackra file contract:
 * Purpose: `SCOPE_PATHS_SETTING`, the transaction setting `Database.withScope` writes with every granted scope path
 *          of the call, joined by `|` (`app.scope_paths`), which the restrictive subtree policy of
 *          `t.belongsToScope()` matches a row's `scope_path` at or below.
 * Boundary: a name only; @stackra/database writes the value (`scopeSettings`) from the verified call's scope, never
 *           from input (ADR 0495 decision 3). Unset or `''`, the restrictive policy does not narrow (ADR 0347 d3).
 * Runtime: node
 * Governing contract: ADR 0327 (decisions 3, 8 and 9); ADR 0347 (decisions 2 and 3); ADR 0239 (amendment of
 *                     2026-12-09, STA-3980).
 */

/** Every granted scope path, `|`-separated, which the restrictive subtree policy matches at or below. */
export const SCOPE_PATHS_SETTING = "app.scope_paths";
