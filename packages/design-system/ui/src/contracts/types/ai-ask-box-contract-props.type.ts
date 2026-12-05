/**
 * Stackra file contract:
 * Purpose: `AiAskBoxContractProps`, the neutral name of the contract `TamoAskBoxContractProps` (ADR 0538 decisions 3 and 35): the public API says
 *          `Ai*` and `Assistant*`, and each product names its assistant in its configuration.
 * Boundary: an alias only; `TamoAskBoxContractProps` holds the code and stays, deprecated, for one minor. The file and code
 *           rename is the neutral-names ADR's.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 3 and 35).
 */
import type { TamoAskBoxContractProps } from "#contracts/types/tamo-ask-box-contract-props.type";

/** The neutral name of `TamoAskBoxContractProps`. */
export type AiAskBoxContractProps<TProposal> = TamoAskBoxContractProps<TProposal>;
