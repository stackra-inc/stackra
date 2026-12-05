/**
 * Stackra file contract:
 * Purpose: `PLAN_VIEW_KEYS`, the typed keys of the web plan view demo's words in
 *          `assets/lang/<locale>/plan_view.json`.
 * Boundary: keys only; the words live in the catalogues. A stand-in for the `#stackra/i18n` keys gen writes (STA-339).
 * Runtime: browser
 * Governing contract: ADR 0080 (typed i18n keys); ADR 0231 (`<module>::<path>`); ADR 0305 (catalogue layout).
 */
import { keys } from "@stackra/i18n";

/** The demo's keys. */
export const PLAN_VIEW_KEYS = keys({
  plan_view: {
    basics: ["title", "find", "found", "draft", "send"],
  },
});
