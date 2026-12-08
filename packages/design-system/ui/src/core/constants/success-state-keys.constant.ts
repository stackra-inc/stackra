/**
 * Stackra file contract:
 * Purpose: `SUCCESS_STATE_KEYS`, the typed keys of SuccessState's own words in `assets/lang/<locale>/ui.json`
 *          (`ui::success_state.*`): the outcome words, the counts and their names, the failures and next-step
 *          headings, and the countdown's visible line, its one announcement and its Keep open button.
 * Boundary: internal: the web and native SuccessState import it by path; no entry exports it. Kept beside `UI_KEYS`
 *           until the two are folded together, so parallel builds never edit one shared file.
 * Runtime: isomorphic
 * Governing contract: ADR 0080 (typed i18n keys); ADR 0231 (`<module>::<path>`); ADR 0403 (seven languages);
 *          STA-3747 (plan S4, owner approval 2026-12-08).
 */
import { keys } from "@stackra/i18n";

/** The keys of SuccessState's own words. */
export const SUCCESS_STATE_KEYS = keys({
  ui: {
    success_state: [
      "done",
      "partial",
      "failed_outcome",
      "counts",
      "created",
      "updated",
      "skipped",
      "failed",
      "failures",
      "next",
      "links",
      "closing_in",
      "closing_announce",
      "keep_open",
    ],
  },
});
