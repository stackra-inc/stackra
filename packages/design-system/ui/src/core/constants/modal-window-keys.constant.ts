/**
 * Stackra file contract:
 * Purpose: `MODAL_WINDOW_KEYS`, the typed keys of a window modal's own words in `assets/lang/<locale>/ui.json`
 *          (`ui::modal_window.*`): the names of `Modal.Expand` ("Expand", then "Restore") and the label of the
 *          open-outside key in the shortcut cheat sheet.
 * Boundary: internal: the web components import it by path. Kept apart from `UI_KEYS` so the window lands without
 *           editing the shared key list.
 * Runtime: isomorphic
 * Governing contract: ADR 0080 (typed i18n keys); ADR 0231 (`<module>::<path>`); ADR 0403 (seven languages); STA-3811.
 */
import { keys } from "@stackra/i18n";

/** A window modal's keys. */
export const MODAL_WINDOW_KEYS = keys({
  ui: {
    modal_window: ["expand", "restore", "open_outside"],
  },
});
