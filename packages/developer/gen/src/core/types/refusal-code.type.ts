/**
 * Stackra file contract:
 * Purpose: `RefusalCode`, every snake_case code gen can report: the keys of `REFUSAL_CATALOGUE`. `GenError.code` is
 *          this type, so a code with no catalogue entry does not type-check at its emit site.
 * Boundary: a type only, derived from the catalogue; never widen it to `string` (the refusal-catalogue test also
 *           greps gen's source for a code that slipped past the type).
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 22); ADR 0231 (snake_case machine codes); STA-3294 question 8.
 */
import type { REFUSAL_CATALOGUE } from "#core/constants/refusal-catalogue.constant";

/** A code gen can report; one key of `REFUSAL_CATALOGUE`. */
export type RefusalCode = keyof typeof REFUSAL_CATALOGUE;
