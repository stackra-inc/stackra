/**
 * Stackra file contract:
 * Purpose: `STARTUP_FILE`, the startup record's file beside a static surface's `index.html` (`./startup.json`), read
 *          when the page holds no inline record, so a static host can change the record (the API base) without
 *          rewriting the page.
 * Boundary: data only; `loadStartupRecord` reads it, a static surface's build writes it.
 * Runtime: browser
 * Governing contract: ADR 0436 (amendment of 2026-12-04, decision 4: `delivery: static`).
 */

/** The static startup record's file, relative to the page. */
export const STARTUP_FILE = "./startup.json";
