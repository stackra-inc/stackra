/**
 * Stackra file contract:
 * Purpose: `FAILURE_KEYS`, the typed keys of the error list's words in `assets/lang/<locale>/ui.json`: a title and a
 *          description for each failure kind (`ui::failure.<kind>.*`), the label of each next step
 *          (`ui::failure.step.*`), and the reference line and its copy button (`ui::failure.reference`,
 *          `ui::failure.copy_reference`).
 * Boundary: internal: the web and native components import it by path. Kept apart from `UI_KEYS` so this wave lands
 *           without editing the shared key list; it folds into `UI_KEYS` when that is next touched. A kind's key segment
 *           is the kind in snake case (`not-found` is `not_found`).
 * Runtime: isomorphic
 * Governing contract: ADR 0080 (typed i18n keys); ADR 0231 (`<module>::<path>`); ADR 0403 (seven languages);
 *          STA-3746 (one error list).
 */
import { keys } from "@stackra/i18n";

/** The error list's keys. */
export const FAILURE_KEYS = keys({
  ui: {
    failure: {
      _: ["reference", "copy_reference"],
      validation: ["title", "description"],
      // oxlint-disable-next-line stackra/no-raw-key-literal -- a catalogue key segment named after the failure kind, not a permission
      permission: ["title", "description"],
      entitlement: ["title", "description"],
      expired: ["title", "description"],
      not_found: ["title", "description"],
      conflict: ["title", "description"],
      rate_limited: ["title", "description"],
      network: ["title", "description"],
      unavailable: ["title", "description"],
      integration: ["title", "description"],
      server: ["title", "description"],
      step: ["retry", "reload", "sign_in", "settings"],
    },
  },
});
