/**
 * Stackra file contract:
 * Purpose: `AiMenuProps`, the neutral name of the web `TamoMenuProps` (ADR 0538 decisions 3 and 35): the public API says
 *          `Ai*` and `Assistant*`, and each product names its assistant in its configuration.
 * Boundary: an alias only; `TamoMenuProps` holds the code and stays, deprecated, for one minor. The file and code
 *           rename is the neutral-names ADR's.
 * Runtime: browser
 * Governing contract: ADR 0538 (decisions 3 and 35).
 */
import type { TamoMenuProps } from "#react/tamo-menu/tamo-menu.props";

/** The neutral name of `TamoMenuProps`. */
export type AiMenuProps = TamoMenuProps;
