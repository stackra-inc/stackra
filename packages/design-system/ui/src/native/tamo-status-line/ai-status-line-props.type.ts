/**
 * Stackra file contract:
 * Purpose: `AiStatusLineProps`, the neutral name of the native `TamoStatusLineProps` (ADR 0538 decisions 3 and 35): the public API says
 *          `Ai*` and `Assistant*`, and each product names its assistant in its configuration.
 * Boundary: an alias only; `TamoStatusLineProps` holds the code and stays, deprecated, for one minor. The file and code
 *           rename is the neutral-names ADR's.
 * Runtime: react-native
 * Governing contract: ADR 0538 (decisions 3 and 35).
 */
import type { TamoStatusLineProps } from "#native/tamo-status-line/tamo-status-line.props";

/** The neutral name of `TamoStatusLineProps`. */
export type AiStatusLineProps = TamoStatusLineProps;
