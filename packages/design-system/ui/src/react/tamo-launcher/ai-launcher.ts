/**
 * Stackra file contract:
 * Purpose: `AiLauncher`, the neutral name of the web `TamoLauncher` (ADR 0538 decisions 3 and 35): the public API says
 *          `Ai*` and `Assistant*`, and each product names its assistant in its configuration.
 * Boundary: an alias only; `TamoLauncher` holds the code and stays, deprecated, for one minor. The file and code
 *           rename is the neutral-names ADR's.
 * Runtime: browser
 * Governing contract: ADR 0538 (decisions 3 and 35).
 */
import { TamoLauncher } from "#react/tamo-launcher/tamo-launcher";

/** The neutral name of `TamoLauncher`. */
export const AiLauncher = TamoLauncher;
