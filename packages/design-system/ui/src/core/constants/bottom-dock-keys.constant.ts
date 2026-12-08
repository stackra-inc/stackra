/**
 * Stackra file contract:
 * Purpose: `BOTTOM_DOCK_KEYS`, the typed keys of the BottomDock's own words in `assets/lang/<locale>/ui.json`
 *          (`ui::bottom_dock.*`): its default name, a counted tab's name, a tab menu's name, the collapse, expand and
 *          close buttons and the resize edge.
 * Boundary: internal: the web component imports it by path. Kept apart from `UI_KEYS` so the dock lands without editing
 *           the shared key list.
 * Runtime: isomorphic
 * Governing contract: ADR 0080 (typed i18n keys); ADR 0231 (`<module>::<path>`); ADR 0403 (seven languages); STA-3811.
 */
import { keys } from "@stackra/i18n";

/** The BottomDock's keys. */
export const BOTTOM_DOCK_KEYS = keys({
  ui: {
    bottom_dock: ["label", "tab_count", "tab_menu", "collapse", "expand", "close", "resize"],
  },
});
