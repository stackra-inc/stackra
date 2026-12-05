/**
 * Stackra file contract:
 * Purpose: `AiStatusLine`, the neutral name of the native `TamoStatusLine` (ADR 0538 decisions 3 and 35): the public API says
 *          `Ai*` and `Assistant*`, and each product names its assistant in its configuration.
 * Boundary: an alias only; `TamoStatusLine` holds the code and stays, deprecated, for one minor. The file and code
 *           rename is the neutral-names ADR's.
 * Runtime: react-native
 * Governing contract: ADR 0538 (decisions 3 and 35).
 */
import { TamoStatusLine } from "#native/tamo-status-line/tamo-status-line";

/** The neutral name of `TamoStatusLine`. */
export const AiStatusLine = TamoStatusLine;
