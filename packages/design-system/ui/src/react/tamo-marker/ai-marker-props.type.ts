/**
 * Stackra file contract:
 * Purpose: `AiMarkerProps`, the neutral name of the web `TamoMarkerProps` (ADR 0538 decisions 3 and 35): the public API says
 *          `Ai*` and `Assistant*`, and each product names its assistant in its configuration.
 * Boundary: an alias only; `TamoMarkerProps` holds the code and stays, deprecated, for one minor. The file and code
 *           rename is the neutral-names ADR's.
 * Runtime: browser
 * Governing contract: ADR 0538 (decisions 3 and 35).
 */
import type { TamoMarkerProps } from "#react/tamo-marker/tamo-marker.props";

/** The neutral name of `TamoMarkerProps`. */
export type AiMarkerProps = TamoMarkerProps;
