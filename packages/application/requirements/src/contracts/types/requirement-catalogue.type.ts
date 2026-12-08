/**
 * Stackra file contract:
 * Purpose: `RequirementCatalogue`, a whole requirement catalogue: the base pack's, or the one resolved for a market
 *          and the dashboard settings.
 * Boundary: type only; validated by `REQUIREMENT_CATALOGUE_SCHEMA` (unique ids, known dependencies, no cycle).
 * Runtime: isomorphic
 * Governing contract: STA-3735.
 */
import type { RequirementDefinition } from "#contracts/types/requirement-definition.type";

/**
 * A versioned list of requirements.
 *
 * @example
 * const catalogue: RequirementCatalogue = { version: "2026-12-08", requirements: [duns, appleEnrolment] };
 */
export type RequirementCatalogue = {
  /** The pack's version, a date or a semver; shown to staff and recorded with each answer for traceability. */
  readonly version: string;
  /** Every requirement, in any order (each carries `order`). */
  readonly requirements: readonly RequirementDefinition[];
};
