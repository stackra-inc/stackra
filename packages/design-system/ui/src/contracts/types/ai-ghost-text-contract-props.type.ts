/**
 * Stackra file contract:
 * Purpose: `AiGhostTextContractProps`, the neutral name of the contract `TamoGhostTextContractProps` (ADR 0538 decisions 3 and 35): the public API says
 *          `Ai*` and `Assistant*`, and each product names its assistant in its configuration.
 * Boundary: an alias only; `TamoGhostTextContractProps` holds the code and stays, deprecated, for one minor. The file and code
 *           rename is the neutral-names ADR's.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 3 and 35).
 */
import type { TamoGhostTextContractProps } from "#contracts/types/tamo-ghost-text-contract-props.type";

/** The neutral name of `TamoGhostTextContractProps`. */
export type AiGhostTextContractProps = TamoGhostTextContractProps;
