/**
 * Stackra file contract:
 * Purpose: Stand-in barrel: the `./browser` entry of @stackra/errors, the page's global error handlers (ADR 0232
 *          amendment of 2026-12-09), until `stackra gen` writes the entry barrels (STA-339).
 * Boundary: names each re-export and declares nothing. Browser only: it listens on the page's global.
 * Runtime: browser
 * Governing contract: ADR 0232 (amendment of 2026-12-09); ADR 0294 (decision 15).
 */
export { installWindowErrorHandlers } from "#browser/functions/install-window-error-handlers.function";
