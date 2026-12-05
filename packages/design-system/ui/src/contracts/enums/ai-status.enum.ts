/**
 * Stackra file contract:
 * Purpose: `AiStatus`, the neutral name of the contract `TamoStatus` (ADR 0538 decisions 3 and 35): the public API says
 *          `Ai*` and `Assistant*`, and each product names its assistant in its configuration.
 * Boundary: an alias only; `TamoStatus` holds the code and stays, deprecated, for one minor. The file and code
 *           rename is the neutral-names ADR's.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 3 and 35).
 */
import { TamoStatus } from "#contracts/enums/tamo-status.enum";

/** The neutral name of `TamoStatus`. */
export const AiStatus = TamoStatus;

/** One value of `AiStatus`. */
export type AiStatus = TamoStatus;
