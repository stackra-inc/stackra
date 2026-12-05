/**
 * Stackra file contract:
 * Purpose: `AssistantMark`, the neutral name of the web `TamoMark` (ADR 0538 decisions 3 and 35): the public API says
 *          `Ai*` and `Assistant*`, and each product names its assistant in its configuration.
 * Boundary: an alias only; `TamoMark` holds the code and stays, deprecated, for one minor. The file and code
 *           rename is the neutral-names ADR's.
 * Runtime: browser
 * Governing contract: ADR 0538 (decisions 3 and 35).
 */
import { TamoMark } from "#react/tamo-mark/tamo-mark";

/** The neutral name of `TamoMark`. */
export const AssistantMark = TamoMark;
