/**
 * Stackra file contract:
 * Purpose: `FEEDBACK_KEYS`, the typed keys of the feedback family's words in `assets/lang/<locale>/ui.json`
 *          (`ui::feedback.*`, STA-3748): one word for each tone ("Information", "Success", "Warning", "Error", "AI",
 *          "Loading"), so a status is never colour alone. The `ai` and `loading` icons are named by theirs.
 * Boundary: internal: the web and native FeedbackIcon import it by path; no entry exports it. Kept beside `UI_KEYS`,
 *           as the other component families' keys are, so parallel builds never edit one shared file.
 * Runtime: isomorphic
 * Governing contract: ADR 0080 (typed i18n keys); ADR 0231 (`<module>::<path>`); ADR 0403 (seven languages); STA-3748.
 */
import { keys } from "@stackra/i18n";

/** The feedback family's keys. */
export const FEEDBACK_KEYS = keys({
  ui: { feedback: ["default", "accent", "success", "warning", "danger", "ai", "loading"] },
});
