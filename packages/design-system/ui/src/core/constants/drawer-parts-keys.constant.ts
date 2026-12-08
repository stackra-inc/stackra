/**
 * Stackra file contract:
 * Purpose: `DRAWER_PARTS_KEYS`, the typed keys of the drawer head's width menu and the stack's layer strips in
 *          `assets/lang/<locale>/ui.json` (`ui::drawer_parts.*`): the menu's name, its trigger's name with the width
 *          now, the four widths, the pixels line, and the strip's "Back to" name.
 * Boundary: internal: the drawers addressed by the URL import it by path; no entry exports it. Kept beside `UI_KEYS`
 *           until the two are folded together, so parallel builds never edit one shared file.
 * Runtime: isomorphic
 * Governing contract: ADR 0080 (typed i18n keys); ADR 0231 (`<module>::<path>`); ADR 0403 (seven languages);
 *          STA-3811 (the width menu and the strips of the layers below).
 */
import { keys } from "@stackra/i18n";

/** The drawer parts' keys. */
export const DRAWER_PARTS_KEYS = keys({
  ui: {
    drawer_parts: ["width", "width_now", "narrow", "standard", "wide", "full", "pixels", "back_to"],
  },
});
