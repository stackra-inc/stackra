/**
 * Stackra file contract:
 * Purpose: `AiAskBoxProps`, the neutral name of the native `TamoAskBoxProps` (ADR 0538 decisions 3 and 35): the public API says
 *          `Ai*` and `Assistant*`, and each product names its assistant in its configuration.
 * Boundary: an alias only; `TamoAskBoxProps` holds the code and stays, deprecated, for one minor. The file and code
 *           rename is the neutral-names ADR's.
 * Runtime: react-native
 * Governing contract: ADR 0538 (decisions 3 and 35).
 */
import type { TamoAskBoxProps } from "#native/tamo-ask-box/tamo-ask-box.props";

/** The neutral name of `TamoAskBoxProps`. */
export type AiAskBoxProps<TProposal> = TamoAskBoxProps<TProposal>;
