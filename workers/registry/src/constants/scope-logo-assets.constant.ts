/**
 * Stackra file contract:
 * Purpose: `SCOPE_LOGO_ASSETS`: the logos a namespace's display configuration may name by key (`"logo": {"asset":
 *          "stackra-wordmark"}`) instead of carrying its SVG inline.
 * Boundary: a constant only. A key here is a convenience for marks the Worker already holds; a new namespace needs no
 *           key, because its configuration may carry its SVG inline (`"logo": {"svg": "<svg …>"}`).
 * Runtime: worker
 * Governing contract: ADR 0453; migrations/0019_scope_display.sql; STA-3774.
 */
import { FIGENTRA_WORDMARK_SVG } from "#src/constants/figentra-wordmark-svg.constant";
import { STACKRA_WORDMARK_SVG } from "#src/constants/stackra-wordmark-svg.constant";

/** Logo SVG markup by asset key. Every value is trusted artwork copied into the Worker. */
export const SCOPE_LOGO_ASSETS: Readonly<Record<string, string>> = {
  "stackra-wordmark": STACKRA_WORDMARK_SVG,
  "figentra-wordmark": FIGENTRA_WORDMARK_SVG,
};
