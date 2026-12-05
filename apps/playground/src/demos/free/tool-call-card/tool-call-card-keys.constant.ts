/**
 * Stackra file contract:
 * Purpose: `TOOL_CALL_CARD_KEYS`, the typed keys of the web tool call card demo's words in
 *          `assets/lang/<locale>/tool_call_card.json`.
 * Boundary: keys only; the words live in the catalogues. A stand-in for the `#stackra/i18n` keys gen writes (STA-339).
 * Runtime: browser
 * Governing contract: ADR 0080 (typed i18n keys); ADR 0231 (`<module>::<path>`); ADR 0305 (catalogue layout).
 */
import { keys } from "@stackra/i18n";

/** The demo's keys. */
export const TOOL_CALL_CARD_KEYS = keys({
  tool_call_card: {
    basics: ["search", "status", "late", "found", "refund", "declined"],
  },
});
