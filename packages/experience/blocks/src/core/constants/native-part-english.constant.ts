/**
 * Stackra file contract:
 * Purpose: `NATIVE_PART_ENGLISH`, the English of the `ui` words in `NATIVE_PART_KEYS`, read from `@stackra/ui`'s own
 *          English catalogue, so the native assistant falls back to the same words the web parts show.
 * Boundary: a constant; the native translator merges it beside the package's own English (`BLOCKS_ENGLISH`). The app's
 *           loaded catalogues (seven languages) win over it.
 * Runtime: isomorphic
 * Governing contract: ADR 0080; ADR 0403 (seven languages); ADR 0538 (decisions 36 and 44).
 */
import enUi from "@stackra/ui/assets/lang/en/ui.json";

/** The ui English the native parts fall back to. */
export const NATIVE_PART_ENGLISH = Object.freeze({
  ui: {
    tool_call_card: enUi.tool_call_card,
    scope_line: enUi.scope_line,
    plan_view: enUi.plan_view,
    no_source_marker: enUi.no_source_marker,
  },
});
