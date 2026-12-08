/**
 * Stackra file contract:
 * Purpose: `FOLD_NOTE_KEYS`, the typed keys of the FoldNote's own words in `assets/lang/<locale>/ui.json`
 *          (`ui::fold_note.*`): the note itself and its Keep open button.
 * Boundary: internal: the web component imports it by path.
 * Runtime: isomorphic
 * Governing contract: ADR 0080 (typed i18n keys); ADR 0231 (`<module>::<path>`); ADR 0403 (seven languages);
 *          STA-3811.
 */
import { keys } from "@stackra/i18n";

/** The FoldNote's keys. */
export const FOLD_NOTE_KEYS = keys({
  ui: {
    fold_note: ["folded", "keep_open"],
  },
});
