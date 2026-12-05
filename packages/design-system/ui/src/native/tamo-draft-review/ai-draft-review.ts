/**
 * Stackra file contract:
 * Purpose: `AiDraftReview`, the neutral name of the native `TamoDraftReview` (ADR 0538 decisions 3 and 35): the public API says
 *          `Ai*` and `Assistant*`, and each product names its assistant in its configuration.
 * Boundary: an alias only; `TamoDraftReview` holds the code and stays, deprecated, for one minor. The file and code
 *           rename is the neutral-names ADR's.
 * Runtime: react-native
 * Governing contract: ADR 0538 (decisions 3 and 35).
 */
import { TamoDraftReview } from "#native/tamo-draft-review/tamo-draft-review";

/** The neutral name of `TamoDraftReview`. */
export const AiDraftReview = TamoDraftReview;
