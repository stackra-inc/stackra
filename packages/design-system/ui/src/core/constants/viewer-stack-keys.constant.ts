/**
 * Stackra file contract:
 * Purpose: `VIEWER_STACK_KEYS`, the typed keys of the ViewerStack's own words in `assets/lang/<locale>/ui.json`
 *          (`ui::viewer_stack.*`): the avatars' accessible name and the counts of people viewing and editing.
 * Boundary: internal: the shared hook imports it by path.
 * Runtime: isomorphic
 * Governing contract: ADR 0080 (typed i18n keys); ADR 0231 (`<module>::<path>`); ADR 0403 (seven languages);
 *          STA-3799.
 */
import { keys } from "@stackra/i18n";

/** The ViewerStack's keys. */
export const VIEWER_STACK_KEYS = keys({
  ui: {
    viewer_stack: ["label", "viewing", "editing"],
  },
});
