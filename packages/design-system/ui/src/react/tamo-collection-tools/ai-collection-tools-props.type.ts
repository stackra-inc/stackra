/**
 * Stackra file contract:
 * Purpose: `AiCollectionToolsProps`, the neutral name of the web `TamoCollectionToolsProps` (ADR 0538 decisions 3 and 35): the public API says
 *          `Ai*` and `Assistant*`, and each product names its assistant in its configuration.
 * Boundary: an alias only; `TamoCollectionToolsProps` holds the code and stays, deprecated, for one minor. The file and code
 *           rename is the neutral-names ADR's.
 * Runtime: browser
 * Governing contract: ADR 0538 (decisions 3 and 35).
 */
import type { TamoCollectionToolsProps } from "#react/tamo-collection-tools/tamo-collection-tools.props";

/** The neutral name of `TamoCollectionToolsProps`. */
export type AiCollectionToolsProps = TamoCollectionToolsProps;
