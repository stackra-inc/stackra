/**
 * Stackra file contract:
 * Purpose: `NAVIGATION_RAIL_KEYS`, the typed keys of the NavigationRail's own words in `assets/lang/<locale>/ui.json`
 *          (`ui::navigation_rail.*`): the rail's spoken name when the app gives it none.
 * Boundary: internal: the web component imports it by path.
 * Runtime: isomorphic
 * Governing contract: ADR 0080 (typed i18n keys); ADR 0231 (`<module>::<path>`); ADR 0403 (seven languages);
 *          STA-3811.
 */
import { keys } from "@stackra/i18n";

/** The NavigationRail's keys. */
export const NAVIGATION_RAIL_KEYS = keys({
  ui: {
    navigation_rail: ["label"],
  },
});
