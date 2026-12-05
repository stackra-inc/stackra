/**
 * Stackra file contract:
 * Purpose: `AiMarker`, the neutral name of the native `TamoMarker` (ADR 0538 decisions 3 and 35): the public API says
 *          `Ai*` and `Assistant*`, and each product names its assistant in its configuration.
 * Boundary: an alias only; `TamoMarker` holds the code and stays, deprecated, for one minor. The file and code
 *           rename is the neutral-names ADR's.
 * Runtime: react-native
 * Governing contract: ADR 0538 (decisions 3 and 35).
 */
import { TamoMarker } from "#native/tamo-marker/tamo-marker";

/** The neutral name of `TamoMarker`. */
export const AiMarker = TamoMarker;
