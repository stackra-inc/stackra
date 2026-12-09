/**
 * Stackra file contract:
 * Purpose: `SPLITTER_KEYS`, the typed keys of the Splitter's own words in `assets/lang/<locale>/ui.json`
 *          (`ui::splitter.*`): the name a splitter takes when its caller passes none.
 * Boundary: internal: the web component imports it by path. Kept apart from `UI_KEYS` so the splitter lands without
 *           editing the shared key list.
 * Runtime: isomorphic
 * Governing contract: ADR 0080 (typed i18n keys); ADR 0231 (`<module>::<path>`); ADR 0403 (seven languages); STA-3811.
 */
import { keys } from "@stackra/i18n";

/** The Splitter's keys. */
export const SPLITTER_KEYS = keys({
  ui: {
    splitter: ["label"],
  },
});
