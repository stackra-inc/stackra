/**
 * Stackra file contract:
 * Purpose: `AssistantMarkState`, what a function `AssistantMarkSlot` is given: the side of the square the mark fills at the size
 *          its place asked for, and the mark's state, so a product's own mark can follow both.
 * Boundary: types only.
 * Runtime: isomorphic
 * Governing contract: ADR 0507 (decision 4: the assistant's mark is the default); STA-3811 (a product's own mark).
 */
import type { AssistantStatus } from "#contracts/enums/assistant-status.enum";

/** Where and how a product's own mark is drawn. */
export interface AssistantMarkState {
  /** The side of the square, in pixels (points on native): 16 at `sm`, 20 at `md`, 28 at `lg`. */
  readonly side: number;
  /** The mark's state. The words beside it say it too, so a mark may draw every state alike. */
  readonly status: AssistantStatus;
}
