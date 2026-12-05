/**
 * Stackra file contract:
 * Purpose: `AiButtonProps`, the neutral name of the native `TamoButtonProps` (ADR 0538 decisions 3 and 35): the public API says
 *          `Ai*` and `Assistant*`, and each product names its assistant in its configuration.
 * Boundary: an alias only; `TamoButtonProps` holds the code and stays, deprecated, for one minor. The file and code
 *           rename is the neutral-names ADR's.
 * Runtime: react-native
 * Governing contract: ADR 0538 (decisions 3 and 35).
 */
import type { TamoButtonProps } from "#native/tamo-button/tamo-button.props";

/** The neutral name of `TamoButtonProps`. */
export type AiButtonProps = TamoButtonProps;
