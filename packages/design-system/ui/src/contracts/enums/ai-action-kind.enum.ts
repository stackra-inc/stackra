/**
 * Stackra file contract:
 * Purpose: `AiActionKind`, the neutral name of the contract `TamoActionKind` (ADR 0538 decisions 3 and 35): the public API says
 *          `Ai*` and `Assistant*`, and each product names its assistant in its configuration.
 * Boundary: an alias only; `TamoActionKind` holds the code and stays, deprecated, for one minor. The file and code
 *           rename is the neutral-names ADR's.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 3 and 35).
 */
import { TamoActionKind } from "#contracts/enums/tamo-action-kind.enum";

/** The neutral name of `TamoActionKind`. */
export const AiActionKind = TamoActionKind;

/** One value of `AiActionKind`. */
export type AiActionKind = TamoActionKind;
