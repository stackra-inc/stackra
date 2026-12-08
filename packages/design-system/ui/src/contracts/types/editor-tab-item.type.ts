/**
 * Stackra file contract:
 * Purpose: one tab of an `EditorTabs` strip: its key, the words on it, an optional icon and whether the document it
 *          opens has unsaved changes. The list of them is the strip's `items`, in the order the strip draws them.
 * Boundary: types only. The tab's content is not part of it: the strip draws the selected tab's content from its
 *           `children`, so the app keeps every document and its state itself.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); ADR 0313 (items keyed by a string id); STA-3811.
 */
import type { CollectionItem } from "#contracts/types/collection-item.type";
import type { IconSlot } from "#contracts/types/icon-slot.type";

/** One tab of an editor tab strip. */
export interface EditorTabItem extends CollectionItem {
  /**
   * The words on the tab and its accessible name. Past 260 px they end in an ellipsis, and the whole text shows on
   * hover.
   */
  readonly label: string;
  /** An icon before the label: an icon name or any icon element. */
  readonly icon?: IconSlot | undefined;
  /**
   * True marks unsaved changes: a dot on the tab (a shape, so not colour alone) and "unsaved changes" in its spoken
   * name.
   */
  readonly isUnsaved?: boolean | undefined;
}
