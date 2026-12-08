/**
 * Stackra file contract:
 * Purpose: `SUCCESS_STATE_KEYS`, the typed keys of the web SuccessState demos' words in
 *          `assets/lang/<locale>/success_state.json`.
 * Boundary: keys only; the words live in the catalogues. A stand-in for the `#stackra/i18n` keys gen writes (STA-339).
 * Runtime: browser
 * Governing contract: ADR 0080 (typed i18n keys); ADR 0231 (`<module>::<path>`); ADR 0305 (catalogue layout);
 *          STA-3747.
 */
import { keys } from "@stackra/i18n";

/** The demos' keys. */
export const SUCCESS_STATE_KEYS = keys({
  success_state: {
    import: ["title", "next", "link", "closed", "again"],
    failures: ["title", "next", "row", "reason_email", "reason_phone", "retry"],
    arabic: ["title", "next"],
  },
});
