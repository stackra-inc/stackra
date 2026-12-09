/**
 * Stackra file contract:
 * Purpose: `MAIN_ACTION_KEYS`, the typed keys of the main action's own words in `assets/lang/<locale>/ui.json`
 *          (`ui::main_action.*`): what a screen reader hears when its work is done and the route ends in a check.
 * Boundary: internal: the web part imports it by path.
 * Runtime: isomorphic
 * Governing contract: ADR 0080 (typed i18n keys); ADR 0231 (`<module>::<path>`); ADR 0403 (seven languages); ADR 0520.
 */
import { keys } from "@stackra/i18n";

/** The main action's keys. */
export const MAIN_ACTION_KEYS = keys({
  ui: {
    main_action: ["done"],
  },
});
