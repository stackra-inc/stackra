/**
 * Stackra file contract:
 * Purpose: `AiSlotContext`, the neutral name of the web `TamoContext` (ADR 0538 decisions 3 and 35): the public API says
 *          `Ai*` and `Assistant*`, and each product names its assistant in its configuration.
 * Boundary: an alias only; `TamoContext` holds the code and stays, deprecated, for one minor. The file and code
 *           rename is the neutral-names ADR's.
 * Runtime: browser
 * Governing contract: ADR 0538 (decisions 3 and 35).
 */
import { TamoContext } from "#react/hooks/tamo-context";

/** The neutral name of `TamoContext`. */
export const AiSlotContext = TamoContext;
