/**
 * Stackra file contract:
 * Purpose: `AiPanel`, the neutral name of the native `TamoPanel` (ADR 0538 decisions 3 and 35): the public API says
 *          `Ai*` and `Assistant*`, and each product names its assistant in its configuration.
 * Boundary: an alias only; `TamoPanel` holds the code and stays, deprecated, for one minor. The file and code
 *           rename is the neutral-names ADR's.
 * Runtime: react-native
 * Governing contract: ADR 0538 (decisions 3 and 35).
 */
import { TamoPanel } from "#native/tamo-panel/tamo-panel";

/** The neutral name of `TamoPanel`. */
export const AiPanel = TamoPanel;
