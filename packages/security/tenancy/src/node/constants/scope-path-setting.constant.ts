/**
 * Stackra file contract:
 * Purpose: `SCOPE_PATH_SETTING`, the transaction setting `Database.withScope` writes for a call with one scope
 *          (`app.scope_path`, that scope's `ltree` path), which `t.belongsToScope()` reads as the default of a new
 *          row's `scope_path`.
 * Boundary: a name only; @stackra/database writes the value (`scopeSettings`) from the verified call's scope, never
 *           from input (ADR 0495 decision 3: only the isolation drivers write an `app.*` setting).
 * Runtime: node
 * Governing contract: ADR 0327 (decisions 3, 8 and 9); ADR 0239 (amendment of 2026-12-09, STA-3980).
 */

/** The one scope's `ltree` path, the default of a new row's `scope_path`. */
export const SCOPE_PATH_SETTING = "app.scope_path";
