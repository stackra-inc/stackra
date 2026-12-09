/**
 * Stackra file contract:
 * Purpose: `SCOPE_PATH_SETTING`, the session setting the ancestor `scope_path` policy reads: every granted scope path,
 *          joined by `|`. `assertRowSecurity` creates the reference ancestor policy on it and sets it for the probe of
 *          each `SCOPE_PATH_TABLES` table.
 * Boundary: data only; the same name `scopeSettings` writes and `Blueprint.rowLevelSecurity` callers pass.
 * Runtime: node
 * Governing contract: ADR 0541 (2026-12-09 amendment); ADR 0327 (decision 3).
 */

/** The setting the ancestor policy reads (`app.scope_paths`). */
export const SCOPE_PATH_SETTING = "app.scope_paths";
