/**
 * Stackra file contract:
 * Purpose: `SPEC_TIERS`, the spec tiers of ADR 0502, smallest first.
 * Boundary: a frozen value.
 * Runtime: isomorphic
 * Governing contract: ADR 0502 (spec tiers); STA-2941 (ported from Figentra Flow 0.11.0).
 */

/** `trivial`, `small`, `feature`, `big`: a tier's index orders it. */
export const SPEC_TIERS: readonly string[] = Object.freeze(["trivial", "small", "feature", "big"]);
