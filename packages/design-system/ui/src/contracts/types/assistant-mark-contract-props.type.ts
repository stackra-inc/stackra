/**
 * Stackra file contract:
 * Purpose: `AssistantMarkContractProps`, the neutral name of the contract `TamoMarkContractProps` (ADR 0538 decisions 3 and 35): the public API says
 *          `Ai*` and `Assistant*`, and each product names its assistant in its configuration.
 * Boundary: an alias only; `TamoMarkContractProps` holds the code and stays, deprecated, for one minor. The file and code
 *           rename is the neutral-names ADR's.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 3 and 35).
 */
import type { TamoMarkContractProps } from "#contracts/types/tamo-mark-contract-props.type";

/** The neutral name of `TamoMarkContractProps`. */
export type AssistantMarkContractProps = TamoMarkContractProps;
