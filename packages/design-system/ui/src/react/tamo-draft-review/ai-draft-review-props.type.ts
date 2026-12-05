/**
 * Stackra file contract:
 * Purpose: `AiDraftReviewProps`, the neutral name of the web `TamoDraftReviewProps` (ADR 0538 decisions 3 and 35): the public API says
 *          `Ai*` and `Assistant*`, and each product names its assistant in its configuration.
 * Boundary: an alias only; `TamoDraftReviewProps` holds the code and stays, deprecated, for one minor. The file and code
 *           rename is the neutral-names ADR's.
 * Runtime: browser
 * Governing contract: ADR 0538 (decisions 3 and 35).
 */
import type { TamoDraftReviewProps } from "#react/tamo-draft-review/tamo-draft-review.props";

/** The neutral name of `TamoDraftReviewProps`. */
export type AiDraftReviewProps = TamoDraftReviewProps;
