/**
 * Stackra file contract:
 * Purpose: `AiFieldHint`, the neutral name of the contract `TamoFieldHint` (ADR 0538 decisions 3 and 35): the public API says
 *          `Ai*` and `Assistant*`, and each product names its assistant in its configuration.
 * Boundary: an alias only; `TamoFieldHint` holds the code and stays, deprecated, for one minor. The file and code
 *           rename is the neutral-names ADR's.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 3 and 35).
 */
import type { TamoFieldHint } from "#contracts/types/tamo-field-hint.type";

/** The neutral name of `TamoFieldHint`. */
export type AiFieldHint = TamoFieldHint;
