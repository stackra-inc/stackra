/**
 * Stackra file contract:
 * Purpose: `STARTUP_RECORD_ID`, the id of the `<script type="application/json">` element the startup record is
 *          written under, by the edge, a static surface's page or the dev server.
 * Boundary: data only; `readStartupRecord` reads it.
 * Runtime: browser
 * Governing contract: ADR 0437 (decision 3).
 */

/** The startup record's element id. */
export const STARTUP_RECORD_ID = "stackra-startup";
