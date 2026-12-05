/**
 * Stackra file contract:
 * Purpose: `AiAskBox`, the neutral name of the web `TamoAskBox` (ADR 0538 decisions 3 and 35): the public API says
 *          `Ai*` and `Assistant*`, and each product names its assistant in its configuration.
 * Boundary: an alias only; `TamoAskBox` holds the code and stays, deprecated, for one minor. The file and code
 *           rename is the neutral-names ADR's.
 * Runtime: browser
 * Governing contract: ADR 0538 (decisions 3 and 35).
 */
import { TamoAskBox } from "#react/tamo-ask-box/tamo-ask-box";

/** The neutral name of `TamoAskBox`. */
export const AiAskBox = TamoAskBox;
