/**
 * Stackra file contract:
 * Purpose: `AiReviewContext`, the neutral name of the web `TamoReviewContext` (ADR 0538 decisions 3 and 35): the public API says
 *          `Ai*` and `Assistant*`, and each product names its assistant in its configuration.
 * Boundary: an alias only; `TamoReviewContext` holds the code and stays, deprecated, for one minor. The file and code
 *           rename is the neutral-names ADR's.
 * Runtime: browser
 * Governing contract: ADR 0538 (decisions 3 and 35).
 */
import { TamoReviewContext } from "#react/hooks/tamo-review-context";

/** The neutral name of `TamoReviewContext`. */
export const AiReviewContext = TamoReviewContext;
