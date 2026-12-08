/**
 * Stackra file contract:
 * Purpose: `EDITOR_TABS_KEYS`, the typed keys of the EditorTabs' own words in `assets/lang/<locale>/ui.json`
 *          (`ui::editor_tabs.*`): the strip's default name, "+", the all-tabs menu, the unsaved mark, the keyboard hints,
 *          the move announcement and a tab's menu. A tab's close button reuses `ui::tabs.close`.
 * Boundary: internal: the web component imports it by path; no entry exports it. Each key exists in every base locale
 *           this package ships (ar, en, fr, de, es, it, nl).
 * Runtime: isomorphic
 * Governing contract: ADR 0080 (typed i18n keys); ADR 0231 (`<module>::<path>`); ADR 0403 (seven languages); STA-3811.
 */
import { keys } from "@stackra/i18n";

/** The EditorTabs' keys. */
export const EDITOR_TABS_KEYS = keys({
  ui: {
    editor_tabs: [
      "label",
      "add",
      "all",
      "unsaved",
      "close_hint",
      "move_hint",
      "moved",
      "menu",
      "move_left",
      "move_right",
      "move_to",
    ],
  },
});
