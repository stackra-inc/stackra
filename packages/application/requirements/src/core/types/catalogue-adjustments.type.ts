/**
 * Stackra file contract:
 * Purpose: `CatalogueAdjustments`, the dashboard's changes applied on top of the base pack and the market overlay:
 *          requirements switched off and required requirements made optional.
 * Boundary: type only; `RequirementsSettings` holds the values (editable per platform and per scope, lockable) and
 *           `resolveCatalogue` applies them last.
 * Runtime: isomorphic
 * Governing contract: STA-3735 ("dashboard-editable defaults").
 */

/**
 * Both lists hold requirement ids; an unknown id is ignored, so a setting outlives a pack that dropped the entry.
 *
 * @example
 * const adjustments: CatalogueAdjustments = { disabled: ["age_rating"], optional: ["distinctness_answers"] };
 */
export type CatalogueAdjustments = {
  /** Requirements removed from every checklist (and from the dependencies of the others). */
  readonly disabled: readonly string[];
  /** Requirements kept on the checklist but no longer waited on by the publishing gate. */
  readonly optional: readonly string[];
};
