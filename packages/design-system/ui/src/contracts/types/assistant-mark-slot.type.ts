/**
 * Stackra file contract:
 * Purpose: `AssistantMarkSlot`, a product's own AI mark (its assistant's tile) that `AssistantMark`, and so every assistant part,
 *          draws in place of the neutral tile: an element that fills the mark's square, or a function of the square's side and
 *          the mark's state.
 * Boundary: types only. The drawing is decorative: the mark around it gives the name or hides it, keeps the size each
 *           place asks for and never mirrors it in right-to-left. Its colours are the product's; theme tokens follow
 *           light and dark. A function is called as the mark draws, so one that needs hooks returns its own component.
 * Runtime: isomorphic
 * Governing contract: ADR 0507 (decision 4: the assistant's mark is the default); STA-3811 (a product's own mark).
 */
import type { ReactElement } from "react";

import type { AssistantMarkState } from "#contracts/types/assistant-mark-state.type";

/** A product's own mark: an element filling the square, or a function of where and how it is drawn. */
export type AssistantMarkSlot = ReactElement | ((state: AssistantMarkState) => ReactElement);
