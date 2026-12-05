/**
 * Stackra file contract:
 * Purpose: `CITATION_MARKER_KEYS`, the typed keys of the web citation marker demo's words in
 *          `assets/lang/<locale>/citation_marker.json`.
 * Boundary: keys only; the words live in the catalogues. A stand-in for the `#stackra/i18n` keys gen writes (STA-339).
 * Runtime: browser
 * Governing contract: ADR 0080 (typed i18n keys); ADR 0231 (`<module>::<path>`); ADR 0305 (catalogue layout).
 */
import { keys } from "@stackra/i18n";

/** The demo's keys. */
export const CITATION_MARKER_KEYS = keys({
  citation_marker: {
    basics: ["fact", "board", "guess"],
  },
});
