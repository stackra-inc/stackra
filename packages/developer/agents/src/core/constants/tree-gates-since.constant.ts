/**
 * Stackra file contract:
 * Purpose: `TREE_GATES_SINCE`, the day FR-30's task trees began; a spec last clarified before it was tasked without them.
 * Boundary: a constant (`YYYY-MM-DD`).
 * Runtime: isomorphic
 * Governing contract: STA-1945 (FR-30); STA-2941 (ported from Figentra Flow 0.11.0).
 */

/** Compared as a string with the day of the last `→ Clarified` history line. */
export const TREE_GATES_SINCE = "2026-11-04";
