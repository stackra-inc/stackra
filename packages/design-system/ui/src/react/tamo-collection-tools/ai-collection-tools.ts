/**
 * Stackra file contract:
 * Purpose: `AiCollectionTools`, the neutral name of the web `TamoCollectionTools` (ADR 0538 decisions 3 and 35): the public API says
 *          `Ai*` and `Assistant*`, and each product names its assistant in its configuration.
 * Boundary: an alias only; `TamoCollectionTools` holds the code and stays, deprecated, for one minor. The file and code
 *           rename is the neutral-names ADR's.
 * Runtime: browser
 * Governing contract: ADR 0538 (decisions 3 and 35).
 */
import { TamoCollectionTools } from "#react/tamo-collection-tools/tamo-collection-tools";

/** The neutral name of `TamoCollectionTools`. */
export const AiCollectionTools = TamoCollectionTools;
