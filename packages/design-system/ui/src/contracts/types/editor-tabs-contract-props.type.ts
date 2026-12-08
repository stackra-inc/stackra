/**
 * Stackra file contract:
 * Purpose: the props of `EditorTabs`, the strip of closable document tabs over a workbench: the open tabs, the
 *          selection as a list of one id (as in `Tabs`), the selected tab's content, and what closing, adding, moving
 *          within the strip and moving to another host do. The app owns the tab list and every change to it.
 * Boundary: types only. Web only: on a phone the app shows one zone at a time with a switcher, not a tab strip, so the
 *           native entry has no `EditorTabs`.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); ADR 0313 (decisions 1, 2 and 5: items and the selection by ids);
 *          WAI-ARIA 1.2 tabs pattern; STA-3811.
 */
import type { ReactNode } from "react";

import type { EditorTabItem } from "#contracts/types/editor-tab-item.type";
import type { SelectionContractProps } from "#contracts/types/selection-contract-props.type";

/**
 * Props of the editor tab strip: a 36 px row of tabs with a close button each, a "+" and the app's own actions at its
 * end, over the selected tab's panel. A tab list always holds exactly one selected tab, so there is no selection mode.
 */
export interface EditorTabsContractProps extends Omit<SelectionContractProps, "selectionMode"> {
  /** The open tabs, in the order the strip draws them. The app owns the list: closing, adding and moving change it. */
  readonly items: readonly EditorTabItem[];
  /** The selected tab's content, drawn in its tab panel under the strip. */
  readonly children?: ReactNode;
  /** What the area under the strip shows while no tab is open, usually an `EmptyState`. */
  readonly emptyState?: ReactNode;
  /** The spoken name of the tab list. Defaults to "Open tabs"; name each strip when a page has two. */
  readonly label?: string | undefined;
  /**
   * Called with a tab's id when its close button, Delete or Backspace on it, a middle click on it or its menu's Close
   * closes it. The app removes the tab and picks the next selection, `selectionAfterClose` (from `.`) choosing the
   * neighbour. Without it the tabs have no close button.
   */
  readonly onClose?: ((id: string) => void) | undefined;
  /** Called when the "+" at the strip's end is pressed; without it there is no "+". */
  readonly onAdd?: (() => void) | undefined;
  /**
   * Called with every tab's id in the new order when a tab moves within the strip: Alt (Option) with Left or Right,
   * its menu's Move left or Move right, or a drag. Without it the order is fixed.
   */
  readonly onReorder?: ((ids: readonly string[]) => void) | undefined;
  /**
   * The id of the host this strip draws, one of the nearest `TabHosts`' hosts. Its tabs then offer "Move to" the other
   * hosts, and take tabs dragged from another host's strip.
   */
  readonly host?: string | undefined;
  /** The app's own controls at the strip's end, after "+": icon buttons, or a menu. */
  readonly actions?: ReactNode;
}
