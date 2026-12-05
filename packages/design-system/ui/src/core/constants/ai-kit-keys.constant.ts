/**
 * Stackra file contract:
 * Purpose: `AI_KIT_KEYS`, the typed keys of the assistant kit's generic parts' own words in
 *          `assets/lang/<locale>/ui.json` (`ui::tool_call_card.*`, `ui::scope_line.*`, `ui::plan_view.*`,
 *          `ui::citation_marker.*`, `ui::no_source_marker.*`, `ui::approval_card.*`).
 * Boundary: internal: the web components import it by path. Kept apart from `UI_KEYS` and `TAMO_KEYS`, so the kit's
 *           neutral words never carry a product name (ADR 0538 decision 3); it folds into `UI_KEYS` when that is next
 *           touched.
 * Runtime: isomorphic
 * Governing contract: ADR 0080 (typed i18n keys); ADR 0231 (`<module>::<path>`); ADR 0403 (seven languages); ADR 0538
 *                     (decisions 23, 36 and 44).
 */
import { keys } from "@stackra/i18n";

/** The assistant kit's generic parts' keys. */
export const AI_KIT_KEYS = keys({
  ui: {
    tool_call_card: ["running", "done", "failed", "denied", "details", "input", "output", "error"],
    scope_line: ["label", "checked", "not_checked", "changed"],
    plan_view: ["label", "progress", "todo", "doing", "done", "failed", "skipped"],
    citation_marker: ["label", "label_titled"],
    no_source_marker: ["label", "description"],
    approval_card: [
      "change",
      "note",
      "send",
      "cancel",
      "expires",
      "undoable",
      "not_undoable",
      "title",
      "waiting",
      "approve",
      "deny",
      "approved",
      "denied",
      "expired",
      "risk",
    ],
  },
});
