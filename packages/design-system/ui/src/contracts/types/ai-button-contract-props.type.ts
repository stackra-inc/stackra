/**
 * Stackra file contract:
 * Purpose: `AiButtonContractProps`, the neutral name of the contract `TamoButtonContractProps` (ADR 0538 decisions 3 and 35): the public API says
 *          `Ai*` and `Assistant*`, and each product names its assistant in its configuration.
 * Boundary: an alias only; `TamoButtonContractProps` holds the code and stays, deprecated, for one minor. The file and code
 *           rename is the neutral-names ADR's.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 3 and 35).
 */
import type { TamoButtonContractProps } from "#contracts/types/tamo-button-contract-props.type";

/** The neutral name of `TamoButtonContractProps`. */
export type AiButtonContractProps = TamoButtonContractProps;
