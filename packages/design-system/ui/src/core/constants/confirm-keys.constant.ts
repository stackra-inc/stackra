/**
 * Stackra file contract:
 * Purpose: `CONFIRM_KEYS`, the typed keys of the confirm-by-cost parts' own words in `assets/lang/<locale>/ui.json`:
 *          the shared cancel word and default question (`ui::confirm.*`), the armed label of a PressAgainButton
 *          (`ui::press_again_button.*`), the name field and hold lines of a HoldConfirmDialog
 *          (`ui::hold_confirm_dialog.*`) and the reason field of a ReasonDialog (`ui::reason_dialog.*`).
 * Boundary: internal: the web and native components import it by path. Kept apart from `UI_KEYS` so this wave lands
 *           without editing the shared key list; it folds into `UI_KEYS` when that is next touched.
 * Runtime: isomorphic
 * Governing contract: ADR 0080 (typed i18n keys); ADR 0231 (`<module>::<path>`); ADR 0403 (seven languages);
 *          STA-3049 (confirm by cost).
 */
import { keys } from "@stackra/i18n";

/** The confirm-by-cost parts' keys. */
export const CONFIRM_KEYS = keys({
  ui: {
    confirm: ["cancel", "question"],
    press_again_button: ["armed"],
    hold_confirm_dialog: ["name_label", "locked", "unlocked", "hint"],
    reason_dialog: ["label", "description", "required", "too_short"],
  },
});
