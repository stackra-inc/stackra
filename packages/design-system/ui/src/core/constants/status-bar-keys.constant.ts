/**
 * Stackra file contract:
 * Purpose: `STATUS_BAR_KEYS`, the typed keys of the StatusBar's own words in `assets/lang/<locale>/ui.json`
 *          (`ui::status_bar.*`): the bar's spoken name ("Status") and the pattern that puts an item's tone into words
 *          before the item's own ("{tone}:").
 * Boundary: internal: the web StatusBar and `statusBarTonePrefix` import it by path; no entry exports it. Kept apart
 *           from `UI_KEYS`, as the other component families' keys are, so parallel builds never edit one shared file.
 * Runtime: isomorphic
 * Governing contract: ADR 0080 (typed i18n keys); ADR 0231 (`<module>::<path>`); ADR 0403 (seven languages); STA-3811.
 */
import { keys } from "@stackra/i18n";

/** The StatusBar's keys. */
export const STATUS_BAR_KEYS = keys({ ui: { status_bar: ["label", "tone"] } });
