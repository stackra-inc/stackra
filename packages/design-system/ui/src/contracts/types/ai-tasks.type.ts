/**
 * Stackra file contract:
 * Purpose: `AiTasks`, the neutral name of the contract `TamoTasks` (ADR 0538 decisions 3 and 35): the public API says
 *          `Ai*` and `Assistant*`, and each product names its assistant in its configuration.
 * Boundary: an alias only; `TamoTasks` holds the code and stays, deprecated, for one minor. The file and code
 *           rename is the neutral-names ADR's.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 3 and 35).
 */
import type { TamoTasks } from "#contracts/types/tamo-tasks.type";

/** The neutral name of `TamoTasks`. */
export type AiTasks = TamoTasks;
