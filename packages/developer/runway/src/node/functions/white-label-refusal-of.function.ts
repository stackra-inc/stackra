/**
 * Stackra file contract:
 * Purpose: `whiteLabelRefusalOf(problems)`, the one refusal message of a white-label build that ADR 0545 decision 6
 *          stops: names the ADR and its docs page, lists each problem, and names the ways forward (the member's own
 *          store accounts through the console's Requirements Center, the product's picker app, or the installable web
 *          app).
 * Boundary: pure; builds a string only. The wording lives here and in `whiteLabelAccountProblems`, nowhere else, so the
 *           mobile job and its tests read one source.
 * Runtime: node
 * Governing contract: ADR 0545 (decisions 2, 3, 5 and 6); STA-3734.
 */

/** The docs page of ADR 0545, which every refusal points at. */
const ADR_PAGE = "/adr/0545-white-label-mobile-apps-and-apple-guidelines-4-2-6-and-4-3";

/**
 * The refusal for `problems` (at least one).
 *
 * @param problems - each reason, as `whiteLabelAccountProblems` returns them.
 * @example
 * whiteLabelRefusalOf(["app_store: a member's branded app never publishes under the platform's App Store account …"]);
 * // "ADR 0545 (/adr/0545-…) refuses this white-label build: app_store: …; the member publishes its own app under its
 * //  own accounts (set them up in the console's Requirements Center, /requirements), joins the product's picker app,
 * //  or uses the installable web app"
 */
export function whiteLabelRefusalOf(problems: readonly string[]): string {
  return `ADR 0545 (${ADR_PAGE}) refuses this white-label build: ${problems.join("; ")}. The member publishes its own app under its own accounts (set them up in the console's Requirements Center, /requirements), joins the product's picker app, or uses the installable web app`;
}
