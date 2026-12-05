/**
 * Stackra file contract:
 * Purpose: `AiDraftReviewContractProps`, the neutral name of the contract `TamoDraftReviewContractProps` (ADR 0538 decisions 3 and 35): the public API says
 *          `Ai*` and `Assistant*`, and each product names its assistant in its configuration.
 * Boundary: an alias only; `TamoDraftReviewContractProps` holds the code and stays, deprecated, for one minor. The file and code
 *           rename is the neutral-names ADR's.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 3 and 35).
 */
import type { TamoDraftReviewContractProps } from "#contracts/types/tamo-draft-review-contract-props.type";

/** The neutral name of `TamoDraftReviewContractProps`. */
export type AiDraftReviewContractProps = TamoDraftReviewContractProps;
