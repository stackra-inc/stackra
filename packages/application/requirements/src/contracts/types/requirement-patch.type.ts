/**
 * Stackra file contract:
 * Purpose: `RequirementPatch`, one change a market overlay makes to the catalogue: a partial requirement merged over
 *          the base entry with the same id, or a whole new requirement, or the removal of one.
 * Boundary: type only; `resolveCatalogue` applies patches in order and validates the result.
 * Runtime: isomorphic
 * Governing contract: STA-3735 ("market packs").
 */
import type { RequirementDefinition } from "#contracts/types/requirement-definition.type";

/**
 * Merge by id; `removed: true` drops the entry (and every dependency on it).
 *
 * @example
 * const patch: RequirementPatch = { id: "duns_number", typicalWait: { minDays: 5, maxDays: 30 } };
 */
export type RequirementPatch = { readonly id: string; readonly removed?: boolean } & Partial<
  Omit<RequirementDefinition, "id">
>;
