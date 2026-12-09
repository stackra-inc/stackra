/**
 * Stackra file contract:
 * Purpose: `AssistantFilterAskProps`, the props of the internal `AssistantFilterAsk` in `assistant-filter-ask.tsx`.
 * Boundary: types only.
 * Runtime: browser
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0507.
 */
import type { CollectionController } from "#contracts/types/collection-controller.type";
import type { CollectionItem } from "#contracts/types/collection-item.type";
import type { AssistantSlot } from "#contracts/types/assistant-slot.type";

/** Props of the ask-to-filter box of a collection. */
export interface AssistantFilterAskProps<TItem extends CollectionItem = CollectionItem> {
  /** The slot `useAssistant` returned for the filter box. */
  readonly slot: AssistantSlot;
  /** The collection whose filters the proposal sets. */
  readonly collection: CollectionController<TItem>;
  /** Called once the proposal is applied or discarded (a popover closes). */
  readonly onDone?: (() => void) | undefined;
}
