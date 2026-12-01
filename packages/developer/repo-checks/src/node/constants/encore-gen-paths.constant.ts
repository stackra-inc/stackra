/**
 * Stackra file contract:
 * Purpose: `ENCORE_GEN_PATHS`, the one tsconfig `paths` entry a service may carry beside its package.json `imports`:
 *          Encore's own `~encore/*` → `./encore.gen/*`, which its bundler needs to resolve `~encore/auth` in a typed
 *          service's generated `http.ts` (STA-2934). `checkEncoreService` accepts it exactly, and
 *          `stackra encore:prepare` keeps it.
 * Boundary: data only.
 * Runtime: node
 * Governing contract: ADR 0091 (decision 2, amendment of 2026-11-09, rule 4); ADR 0237 (STA-2934 note).
 */

/** Encore's generated-code path, as Encore's own templates write it. */
export const ENCORE_GEN_PATHS: Readonly<Record<string, readonly string[]>> = Object.freeze({
  "~encore/*": Object.freeze(["./encore.gen/*"]),
});
