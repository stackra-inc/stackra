/**
 * Stackra file contract:
 * Purpose: `AssistantIdentity`, how a product's assistant looks and speaks in every assistant part: its own mark in
 *          place of the neutral tile, and its own words (its name among them) in place of the neutral ones.
 * Boundary: types only. Both are optional: what a product leaves out keeps Stackra's neutral default.
 * Runtime: isomorphic
 * Governing contract: ADR 0507 (decision 4, as amended by STA-3880: a product passes its own name, mark and words).
 */
import type { AssistantMarkSlot } from "#contracts/types/assistant-mark-slot.type";
import type { AssistantText } from "#contracts/types/assistant-text.type";

/** A product's assistant: its mark and its words. */
export interface AssistantIdentity {
  /** The product's own mark: an element that fills the mark's square, or a function of its side and state. */
  readonly mark?: AssistantMarkSlot | undefined;
  /** The product's own words, asked first for each key; `undefined` from it keeps the neutral word. */
  readonly text?: AssistantText | undefined;
}
