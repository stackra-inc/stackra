/**
 * Stackra file contract:
 * Purpose: `REQUIREMENTS_KEYS`, the typed keys of the Requirements Center parts' own words in
 *          `assets/lang/<locale>/ui.json` (`ui::requirements.*`): the status words, the store names, the readiness
 *          line, the row notes, the drawer's sections and actions, the attest form, the support dialog, the four
 *          states and the failure of each action.
 * Boundary: internal: the web and native parts import it by path; no entry exports it. Kept beside `UI_KEYS` until the
 *           two are folded together, so parallel builds never edit one shared file. Each key exists in all seven
 *           locales with the English placeholders.
 * Runtime: isomorphic
 * Governing contract: ADR 0080 (typed i18n keys); ADR 0231 (`<module>::<path>`); ADR 0403 (seven languages); STA-3735.
 */
import { keys } from "@stackra/i18n";

/** The catalogue keys of the Requirements Center words. */
export const REQUIREMENTS_KEYS = keys({
  ui: {
    requirements: [
      // The status chip.
      "status_not_started",
      "status_in_progress",
      "status_waiting_on_store",
      "status_done",
      "status_label",
      // The stores and the switch between them.
      "store_app_store",
      "store_google_play",
      "stores_label",
      // The checklist header and rows.
      "checklist_label",
      "ready",
      "left",
      "required",
      "next_step",
      "blocked_by",
      "wait_days",
      "wait_range",
      "loading",
      "empty_title",
      "empty_description",
      "error_title",
      "error_description",
      "retry",
      // The steps drawer.
      "close",
      "steps",
      "step_number",
      "documents",
      "typical_wait",
      "last_check",
      "check_passed",
      "check_failed",
      "checked_at",
      "updated_at",
      "start",
      "waiting",
      "run_check",
      "complete",
      // The attest form.
      "confirm_required",
      "text_required",
      "url_invalid",
      "submit_answer",
      "answered",
      // The support dialog.
      "contact_support",
      "support_title",
      "support_description",
      "support_message",
      "support_required",
      "support_send",
      "support_cancel",
      "support_open",
      "support_sent",
      // The failure of each action, never the server's own text.
      "failed_start",
      "failed_attest",
      "failed_waiting",
      "failed_complete",
      "failed_check",
      "failed_support",
    ],
  },
});
