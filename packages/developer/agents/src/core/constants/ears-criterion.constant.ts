/**
 * Stackra file contract:
 * Purpose: `EARS_CRITERION`, the EARS forms an acceptance criterion takes: `WHEN … THE … SHALL`, `IF … THEN THE …
 *          SHALL`, `WHILE … THE … SHALL`, `WHERE … THE … SHALL` and `THE … SHALL`.
 * Boundary: a regular expression over the criterion's text after its id.
 * Runtime: isomorphic
 * Governing contract: ADR 0502 (acceptance criteria); STA-2941 (ported from Figentra Flow 0.11.0).
 */

/** Tested against the trimmed text of a `- **AC-###**:` line. */
export const EARS_CRITERION =
  /^(?:WHEN \S.*? THE \S.*? SHALL \S|IF \S.*? THEN THE \S.*? SHALL \S|WHILE \S.*? THE \S.*? SHALL \S|WHERE \S.*? THE \S.*? SHALL \S|THE \S.*? SHALL \S)/;
