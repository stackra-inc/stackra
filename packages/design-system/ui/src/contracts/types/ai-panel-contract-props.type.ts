/**
 * Stackra file contract:
 * Purpose: `AiPanelContractProps`, the neutral name of the contract `TamoPanelContractProps` (ADR 0538 decisions 3 and 35): the public API says
 *          `Ai*` and `Assistant*`, and each product names its assistant in its configuration.
 * Boundary: an alias only; `TamoPanelContractProps` holds the code and stays, deprecated, for one minor. The file and code
 *           rename is the neutral-names ADR's.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 3 and 35).
 */
import type { TamoPanelContractProps } from "#contracts/types/tamo-panel-contract-props.type";

/** The neutral name of `TamoPanelContractProps`. */
export type AiPanelContractProps = TamoPanelContractProps;
