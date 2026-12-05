/**
 * Stackra file contract:
 * Purpose: `AiScope`, the neutral name of the contract `TamoScope` (ADR 0538 decisions 3 and 35): the public API says
 *          `Ai*` and `Assistant*`, and each product names its assistant in its configuration.
 * Boundary: an alias only; `TamoScope` holds the code and stays, deprecated, for one minor. The file and code
 *           rename is the neutral-names ADR's.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 3 and 35).
 */
import type { TamoScope } from "#contracts/types/tamo-scope.type";

/** The neutral name of `TamoScope`. */
export type AiScope = TamoScope;
