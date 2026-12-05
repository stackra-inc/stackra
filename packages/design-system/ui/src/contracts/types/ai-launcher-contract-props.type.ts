/**
 * Stackra file contract:
 * Purpose: `AiLauncherContractProps`, the neutral name of the contract `TamoLauncherContractProps` (ADR 0538 decisions 3 and 35): the public API says
 *          `Ai*` and `Assistant*`, and each product names its assistant in its configuration.
 * Boundary: an alias only; `TamoLauncherContractProps` holds the code and stays, deprecated, for one minor. The file and code
 *           rename is the neutral-names ADR's.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 3 and 35).
 */
import type { TamoLauncherContractProps } from "#contracts/types/tamo-launcher-contract-props.type";

/** The neutral name of `TamoLauncherContractProps`. */
export type AiLauncherContractProps = TamoLauncherContractProps;
