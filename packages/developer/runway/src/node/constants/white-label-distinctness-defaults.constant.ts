/**
 * Stackra file contract:
 * Purpose: `WHITE_LABEL_DISTINCTNESS_DEFAULTS`, the distinctness questions a member answers before Runway builds its
 *          own branded app (ADR 0545 decision 6, after Apple guideline 4.2.6's "unique customer experiences"): its own
 *          name and brand, its own content, which features it switches on, and its support and privacy URLs.
 * Boundary: data only, and only the default: a product lists its own question ids in the root runway's
 *           `mobile.<app>.whiteLabel.distinctness`, which replaces this list. The questions' wording is the console's
 *           (the Requirements Center); the mobile job only checks that each id has a recorded, non-blank answer.
 * Runtime: node
 * Governing contract: ADR 0545 (decision 6 and enforcement: the questions are runway data, not code); STA-3734.
 */

/** The question ids asked when the app's `whiteLabel.distinctness` is absent. */
export const WHITE_LABEL_DISTINCTNESS_DEFAULTS: readonly string[] = Object.freeze([
  // The member's own name and brand, not the product's.
  "name_and_brand",
  // The member's own content (catalogue, classes, pages), not the template's sample content.
  "own_content",
  // Which features the member switches on, so two members' apps do not ship the same feature set by default.
  "features",
  // Where the member's customers get support.
  "support_url",
  // The member's own privacy policy.
  "privacy_url",
]);
