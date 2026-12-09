/**
 * Stackra file contract:
 * Purpose: `ERROR_RATCHET_BASELINE_FILE`, the committed baseline of `stackra error-ratchet`, repository-relative: per
 *          rule, each member directory and the number of sites it may still hold. A member not listed holds none.
 * Boundary: data only.
 * Runtime: node
 * Governing contract: ADR 0232 (enforcement amendment of 2026-12-09); STA-3950; STA-3959 (the burn-down).
 */

/** The baseline file the error ratchet reads and, with `--write`, lowers. */
export const ERROR_RATCHET_BASELINE_FILE = "tools/scripts/error-ratchet.baseline.yaml";
