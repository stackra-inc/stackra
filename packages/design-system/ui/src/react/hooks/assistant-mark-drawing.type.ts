/**
 * Stackra file contract:
 * Purpose: `AssistantMarkDrawing`, what `useAssistantMark` resolves for a `AssistantMark`: the square's side, the mark's state and
 *          the product's own mark ready to draw, or none for the neutral tile.
 * Boundary: a type only.
 * Runtime: isomorphic
 * Governing contract: ADR 0305 (rule 12: one declaration per file); STA-3811 (a product's own mark).
 */
import type { ReactElement } from "react";

import type { AssistantMarkState } from "#contracts/types/assistant-mark-state.type";

/** What a AssistantMark draws. */
export interface AssistantMarkDrawing extends AssistantMarkState {
  /** The product's own mark, drawn for this side and state; `undefined` draws the neutral tile. */
  readonly productMark: ReactElement | undefined;
}
