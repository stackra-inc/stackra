/**
 * Stackra file contract:
 * Purpose: `SCOPE_LINE_KEYS`, the typed keys of the web scope line demo's words in
 *          `assets/lang/<locale>/scope_line.json`.
 * Boundary: keys only; the words live in the catalogues. A stand-in for the `#stackra/i18n` keys gen writes (STA-339).
 * Runtime: browser
 * Governing contract: ADR 0080 (typed i18n keys); ADR 0231 (`<module>::<path>`); ADR 0305 (catalogue layout).
 */
import { keys } from "@stackra/i18n";

/** The demo's keys. */
export const SCOPE_LINE_KEYS = keys({
  scope_line: {
    basics: ["orders", "shipments", "returns", "order"],
  },
});
