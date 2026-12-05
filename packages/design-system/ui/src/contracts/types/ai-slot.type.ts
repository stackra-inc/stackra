/**
 * Stackra file contract:
 * Purpose: `AiSlot`, the neutral name of the contract `TamoSlot` (ADR 0538 decisions 3 and 35): the public API says
 *          `Ai*` and `Assistant*`, and each product names its assistant in its configuration.
 * Boundary: an alias only; `TamoSlot` holds the code and stays, deprecated, for one minor. The file and code
 *           rename is the neutral-names ADR's.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 3 and 35).
 */
import type { TamoSlot } from "#contracts/types/tamo-slot.type";

/** The neutral name of `TamoSlot`. */
export type AiSlot = TamoSlot;
