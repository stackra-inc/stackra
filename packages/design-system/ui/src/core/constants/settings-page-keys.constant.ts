/**
 * Stackra file contract:
 * Purpose: `SETTINGS_PAGE_KEYS`, the typed keys of SettingsPage's own words in `assets/lang/<locale>/ui.json`
 *          (`ui::settings_page.*`): the side menu's landmark name, the narrow-width section picker's label, the close
 *          button's name, the save bar's "Changes wait for Save" and the four words of the leave question.
 * Boundary: internal: the web and native SettingsPage import it by path; no entry exports it. Kept beside `UI_KEYS`
 *           until the two are folded together, so parallel builds never edit one shared file (the SaveBar's pattern).
 * Runtime: isomorphic
 * Governing contract: ADR 0080 (typed i18n keys); ADR 0231 (`<module>::<path>`); ADR 0403 (seven languages); STA-3855.
 */
import { keys } from "@stackra/i18n";

/** SettingsPage's keys. */
export const SETTINGS_PAGE_KEYS = keys({
  ui: {
    settings_page: [
      "label",
      "section",
      "close",
      "pending",
      "leave_title",
      "leave_description",
      "keep_editing",
      "discard",
    ],
  },
});
