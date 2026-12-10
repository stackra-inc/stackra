/**
 * Stackra file contract:
 * Purpose: `STAGED_REFUSAL_CODES`, the refusals gen reports as warnings for one release cycle so products can fix them
 *          before they block: `call_isolation_missing` (STA-2807, new in 0.34) and `field_unclassified` (STA-3957, new in
 *          0.35: a product's personal- or secret-looking model field must be classified or opted out). The five checks staged in
 *          0.19 (`action_risk_below_write`, `idempotency_missing`, `query_above_l1`, `step_up_missing` and
 *          `model_tenancy_migration_missing`) were promised to block from 0.20 and refuse everywhere now (STA-2808).
 * Boundary: data only. `generateMember` downgrades these codes unless it runs strict (`STACKRA_GEN_STRICT=1`); every
 *           other refusal blocks as before. A code leaves this set when its warning cycle ends; once the set is empty,
 *           the set, the strict switch and the `gen-strict-env` repo check go with it.
 * Runtime: isomorphic
 * Governing contract: ADR 0099 (the write floor), ADR 0136 (decision 3), ADR 0239 (decision 1), ADR 0406; STA-2096,
 *                     STA-340 (owner: stage, warn in 0.19, error in 0.20); STA-2807 (call isolation); STA-2808;
 *                     STA-3957 (classification coverage, ADR 0147 amendment 2026-12-09).
 */

/** The refusal codes reported as warnings unless gen runs strict. */
export const STAGED_REFUSAL_CODES: ReadonlySet<string> = new Set([
  "call_isolation_missing",
  "field_unclassified",
]);
