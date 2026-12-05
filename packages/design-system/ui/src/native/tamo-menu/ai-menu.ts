/**
 * Stackra file contract:
 * Purpose: `AiMenu`, the neutral name of the native `TamoMenu` (ADR 0538 decisions 3 and 35): the public API says
 *          `Ai*` and `Assistant*`, and each product names its assistant in its configuration.
 * Boundary: an alias only; `TamoMenu` holds the code and stays, deprecated, for one minor. The file and code
 *           rename is the neutral-names ADR's.
 * Runtime: react-native
 * Governing contract: ADR 0538 (decisions 3 and 35).
 */
import { TamoMenu } from "#native/tamo-menu/tamo-menu";

/** The neutral name of `TamoMenu`. */
export const AiMenu = TamoMenu;
