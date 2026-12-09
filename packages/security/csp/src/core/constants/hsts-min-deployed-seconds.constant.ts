/**
 * Stackra file contract:
 * Purpose: `HSTS_MIN_DEPLOYED_SECONDS`, the shortest HSTS max-age a deployed environment accepts: one year,
 *          31,536,000 seconds (STA-3920).
 * Boundary: a plain number. It is the floor the HSTS preload list asks for too (`PRELOAD_MIN_SECONDS` in
 *           `security-headers.function.ts`), and below it a browser forgets the https-only rule within the year.
 * Runtime: isomorphic
 * Governing contract: ADR 0334 (rule 12, note of 2026-12-09); ADR 0237 (edge headers); STA-3920.
 */

/** One year in seconds. */
export const HSTS_MIN_DEPLOYED_SECONDS = 31_536_000;
