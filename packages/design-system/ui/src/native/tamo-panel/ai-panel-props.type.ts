/**
 * Stackra file contract:
 * Purpose: `AiPanelProps`, the neutral name of the native `TamoPanelProps` (ADR 0538 decisions 3 and 35): the public API says
 *          `Ai*` and `Assistant*`, and each product names its assistant in its configuration.
 * Boundary: an alias only; `TamoPanelProps` holds the code and stays, deprecated, for one minor. The file and code
 *           rename is the neutral-names ADR's.
 * Runtime: react-native
 * Governing contract: ADR 0538 (decisions 3 and 35).
 */
import type { TamoPanelProps } from "#native/tamo-panel/tamo-panel.props";

/** The neutral name of `TamoPanelProps`. */
export type AiPanelProps = TamoPanelProps;
