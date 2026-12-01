/**
 * Stackra file contract:
 * Purpose: `SPEC_STATUS_WORDS`, the declared `**Status**` values of a spec in stage order, then the two closing ones.
 * Boundary: a frozen value.
 * Runtime: isomorphic
 * Governing contract: ADR 0120 (spec states); ADR 0502; STA-2941 (ported from Figentra Flow 0.11.0).
 */

/** Draft → Clarified → Planned → Tasked → Implementing → Done, then Abandoned and Superseded. */
export const SPEC_STATUS_WORDS: readonly string[] = Object.freeze([
  "draft",
  "clarified",
  "planned",
  "tasked",
  "implementing",
  "done",
  "abandoned",
  "superseded",
]);
