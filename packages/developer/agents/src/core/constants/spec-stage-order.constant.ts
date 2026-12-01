/**
 * Stackra file contract:
 * Purpose: `SPEC_STAGE_ORDER`, the stages a spec passes after Draft, in order: the stages an approval line names and the
 *          ones `stackra spec gate stage` accepts.
 * Boundary: a frozen value.
 * Runtime: isomorphic
 * Governing contract: ADR 0502; ADR 0120; STA-2941 (ported from Figentra Flow 0.11.0).
 */

/** The stages, earliest first. */
export const SPEC_STAGE_ORDER: readonly string[] = Object.freeze([
  "clarified",
  "planned",
  "tasked",
  "implementing",
  "done",
]);
