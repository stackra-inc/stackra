/**
 * Stackra file contract:
 * Purpose: `AiActionItem`, the neutral name of the contract `TamoActionItem` (ADR 0538 decisions 3 and 35): the public API says
 *          `Ai*` and `Assistant*`, and each product names its assistant in its configuration.
 * Boundary: an alias only; `TamoActionItem` holds the code and stays, deprecated, for one minor. The file and code
 *           rename is the neutral-names ADR's.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 3 and 35).
 */
import type { TamoActionItem } from "#contracts/types/tamo-action-item.type";

/** The neutral name of `TamoActionItem`. */
export type AiActionItem = TamoActionItem;
