/**
 * Stackra file contract:
 * Purpose: `AiButton`, the neutral name of the native `TamoButton` (ADR 0538 decisions 3 and 35): the public API says
 *          `Ai*` and `Assistant*`, and each product names its assistant in its configuration.
 * Boundary: an alias only; `TamoButton` holds the code and stays, deprecated, for one minor. The file and code
 *           rename is the neutral-names ADR's.
 * Runtime: react-native
 * Governing contract: ADR 0538 (decisions 3 and 35).
 */
import { TamoButton } from "#native/tamo-button/tamo-button";

/** The neutral name of `TamoButton`. */
export const AiButton = TamoButton;
