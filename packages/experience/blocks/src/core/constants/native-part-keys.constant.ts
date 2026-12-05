/**
 * Stackra file contract:
 * Purpose: `NATIVE_PART_KEYS`, the `@stackra/ui` words the native assistant draws in place of the web-only generic
 *          parts (`ToolCallCard`, `ScopeLine`, `PlanView` and `NoSourceMarker` have no native implementation yet): a
 *          tool call's status, the scope line's headings, a plan step's state and the no-source marker.
 * Boundary: typed keys only, into the `ui` catalogue that `@stackra/ui` ships in seven languages; no new words. The
 *           native translator carries their English as the fallback (`NATIVE_PART_ENGLISH`).
 * Runtime: isomorphic
 * Governing contract: ADR 0080 (typed i18n keys); ADR 0231 (`<module>::<path>`); ADR 0403 (seven languages); ADR 0538
 *                     (decisions 36 and 44).
 */
import { keys } from "@stackra/i18n";

/** The ui words the native parts reuse. */
export const NATIVE_PART_KEYS = keys({
  ui: {
    tool_call_card: ["running", "done", "failed", "denied"],
    scope_line: ["label", "checked", "not_checked", "changed"],
    plan_view: ["label", "todo", "doing", "done", "failed", "skipped"],
    no_source_marker: ["label", "description"],
  },
});
