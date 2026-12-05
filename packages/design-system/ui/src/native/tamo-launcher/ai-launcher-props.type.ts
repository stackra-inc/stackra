/**
 * Stackra file contract:
 * Purpose: `AiLauncherProps`, the neutral name of the native `TamoLauncherProps` (ADR 0538 decisions 3 and 35): the public API says
 *          `Ai*` and `Assistant*`, and each product names its assistant in its configuration.
 * Boundary: an alias only; `TamoLauncherProps` holds the code and stays, deprecated, for one minor. The file and code
 *           rename is the neutral-names ADR's.
 * Runtime: react-native
 * Governing contract: ADR 0538 (decisions 3 and 35).
 */
import type { TamoLauncherProps } from "#native/tamo-launcher/tamo-launcher.props";

/** The neutral name of `TamoLauncherProps`. */
export type AiLauncherProps = TamoLauncherProps;
