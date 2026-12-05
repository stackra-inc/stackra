/**
 * Stackra file contract:
 * Purpose: `AiGhostTextProps`, the neutral name of the web `TamoGhostTextProps` (ADR 0538 decisions 3 and 35): the public API says
 *          `Ai*` and `Assistant*`, and each product names its assistant in its configuration.
 * Boundary: an alias only; `TamoGhostTextProps` holds the code and stays, deprecated, for one minor. The file and code
 *           rename is the neutral-names ADR's.
 * Runtime: browser
 * Governing contract: ADR 0538 (decisions 3 and 35).
 */
import type { TamoGhostTextProps } from "#react/tamo-ghost-text/tamo-ghost-text.props";

/** The neutral name of `TamoGhostTextProps`. */
export type AiGhostTextProps = TamoGhostTextProps;
