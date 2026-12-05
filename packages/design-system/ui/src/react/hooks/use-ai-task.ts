/**
 * Stackra file contract:
 * Purpose: `useAiTask`, the neutral name of the web `useTamoTask` (ADR 0538 decisions 3 and 35): the public API says
 *          `Ai*` and `Assistant*`, and each product names its assistant in its configuration.
 * Boundary: an alias only; `useTamoTask` holds the code and stays, deprecated, for one minor. The file and code
 *           rename is the neutral-names ADR's.
 * Runtime: browser
 * Governing contract: ADR 0538 (decisions 3 and 35).
 */
import { useTamoTask } from "#react/hooks/use-tamo-task";

/** The neutral name of `useTamoTask`. */
export const useAiTask = useTamoTask;
