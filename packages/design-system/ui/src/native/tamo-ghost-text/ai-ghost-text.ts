/**
 * Stackra file contract:
 * Purpose: `AiGhostText`, the neutral name of the native `TamoGhostText` (ADR 0538 decisions 3 and 35): the public API says
 *          `Ai*` and `Assistant*`, and each product names its assistant in its configuration.
 * Boundary: an alias only; `TamoGhostText` holds the code and stays, deprecated, for one minor. The file and code
 *           rename is the neutral-names ADR's.
 * Runtime: react-native
 * Governing contract: ADR 0538 (decisions 3 and 35).
 */
import { TamoGhostText } from "#native/tamo-ghost-text/tamo-ghost-text";

/** The neutral name of `TamoGhostText`. */
export const AiGhostText = TamoGhostText;
