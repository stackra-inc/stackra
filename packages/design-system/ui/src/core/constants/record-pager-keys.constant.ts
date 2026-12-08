/**
 * Stackra file contract:
 * Purpose: `RECORD_PAGER_KEYS`, the typed keys of RecordPager's and RecordSaveActions' own words in
 *          `assets/lang/<locale>/ui.json` (`ui::record_pager.*`): the group's name, "5 of 7", the two buttons, the
 *          unsaved-changes question and the Save and "Save and next" buttons.
 * Boundary: internal: the web and native record pager import it by path; no entry exports it. Kept beside `UI_KEYS`
 *           until the two are folded together, so parallel builds never edit one shared file.
 * Runtime: isomorphic
 * Governing contract: ADR 0080 (typed i18n keys); ADR 0231 (`<module>::<path>`); ADR 0403 (seven languages);
 *          STA-3747 (plan S4, owner approval 2026-12-08).
 */
import { keys } from "@stackra/i18n";

/** The record pager's keys. */
export const RECORD_PAGER_KEYS = keys({
  ui: {
    record_pager: [
      "label",
      "position",
      "previous",
      "next",
      "discard_title",
      "discard_description",
      "discard",
      "keep_editing",
      "save",
      "save_and_next",
    ],
  },
});
