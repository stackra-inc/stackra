/**
 * Stackra file contract:
 * Purpose: `RECORD_PAGER_KEYS`, the typed keys of the web RecordPager demos' words in
 *          `assets/lang/<locale>/record_pager.json`.
 * Boundary: keys only; the words live in the catalogues. A stand-in for the `#stackra/i18n` keys gen writes (STA-339).
 * Runtime: browser
 * Governing contract: ADR 0080 (typed i18n keys); ADR 0231 (`<module>::<path>`); ADR 0305 (catalogue layout);
 *          STA-3747.
 */
import { keys } from "@stackra/i18n";

/** The demos' keys. */
export const RECORD_PAGER_KEYS = keys({
  record_pager: {
    view: ["list", "by_items", "open_only", "open", "paid", "items", "close"],
    edit: ["list", "note", "close"],
    arabic: ["title"],
  },
});
