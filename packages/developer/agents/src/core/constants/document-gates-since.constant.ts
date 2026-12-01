/**
 * Stackra file contract:
 * Purpose: `DOCUMENT_GATES_SINCE`, the day the document gates (FR-26 to FR-29: sources, interfaces, placeholders,
 *          vague words) began; a spec last clarified before it keeps the rules it was approved under.
 * Boundary: a constant (`YYYY-MM-DD`).
 * Runtime: isomorphic
 * Governing contract: STA-1945 (FR-26 to FR-29); STA-2941 (ported from Figentra Flow 0.11.0).
 */

/** Compared as a string with the day of the last `→ Clarified` history line. */
export const DOCUMENT_GATES_SINCE = "2026-11-03";
