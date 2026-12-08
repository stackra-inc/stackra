/**
 * Stackra file contract:
 * Purpose: `STEP_UP_DIALOG_KEYS`, the typed keys of the IdentityCheckDialog's own words in `assets/lang/<locale>/ui.json`
 *          (`ui::step_up_dialog.*`): the title, the two ways to confirm, the code's field and lines, the buttons and
 *          the three problems.
 * Boundary: internal: the shared hook imports it by path.
 * Runtime: isomorphic
 * Governing contract: ADR 0080 (typed i18n keys); ADR 0231 (`<module>::<path>`); ADR 0403 (seven languages);
 *          STA-3799.
 */
import { keys } from "@stackra/i18n";

/** The IdentityCheckDialog's keys. */
export const STEP_UP_DIALOG_KEYS = keys({
  ui: {
    step_up_dialog: [
      "title",
      "passkey",
      "send_code",
      "code_label",
      "code_sent",
      "code_sent_to",
      "resend",
      "confirm",
      "cancel",
      "passkey_failed",
      "code_wrong",
      "send_failed",
    ],
  },
});
