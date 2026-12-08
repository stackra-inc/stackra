/**
 * Stackra file contract:
 * Purpose: `BottomDockContractProps`, the props of the `BottomDock`: a panel along the bottom of a desktop app's main
 *          area, a head of tabs with the app's own actions at its end over the selected tab's panel, resizable from its
 *          top edge, collapsible to its head and closable by the app; each tab can open the app's own menu, where
 *          "Move to" another place lives.
 * Boundary: types only. Web only: a phone has no dock, so there is no native twin; on a phone the app shows the same
 *           tabs one at a time in a sheet or a screen of their own, with a switcher. The selection, the height and the
 *           collapsed state are each controlled (the value and its `on…Change`) or the dock's own (the `default…`).
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); WAI-ARIA 1.2 tabs and window splitter patterns; STA-3811 (the bottom dock:
 *          220 tall, head 36, tabs 28, resized from 120 to 480 by drag; every tab has the same menu, by right-click or
 *          Shift+F10).
 */
import type { ReactNode } from "react";

import type { BottomDockTab } from "#contracts/types/bottom-dock-tab.type";
import type { MenuSection } from "#contracts/types/menu-section.type";

/** Props of the `BottomDock`. */
export interface BottomDockContractProps {
  /**
   * The tabs, in order. The app owns the list: a tab it moves to another place (from the tab's menu, or a drag the app
   * handles) leaves this list and keeps its id there. When the selected tab leaves, the first tab is selected.
   */
  readonly tabs: readonly BottomDockTab[];
  /** Draws the panel of the tab with this id; called for the selected tab only. The panel scrolls inside the dock. */
  readonly renderPanel: (id: string) => ReactNode;
  /** The selected tab's id, when the app owns the selection; pair it with `onSelectionChange`. */
  readonly selectedId?: string | undefined;
  /** The tab selected first when the dock owns the selection; the first tab when left out. */
  readonly defaultSelectedId?: string | undefined;
  /** Called with the id of the tab the person picks, by pointer or with the arrow keys. */
  readonly onSelectionChange?: ((id: string) => void) | undefined;
  /**
   * The app's own actions at the end of the head, before the collapse button: small ghost icon buttons, each with its
   * accessible name, such as clear, filter or maximise.
   */
  readonly actions?: ReactNode;
  /** Called by the close button at the very end of the head, which is drawn only with it; the app then hides the dock. */
  readonly onClose?: (() => void) | undefined;
  /**
   * The menu of a tab, opened by a right-click on it, or by Shift+F10 or the menu key while it has focus: the app's own
   * actions for that tab, such as "Move to" the other places that hold tabs, a split or a close. Called with the tab's
   * id; a tab whose menu has no sections opens none, and the browser's own menu opens instead.
   */
  readonly tabMenu?: ((id: string) => readonly MenuSection[]) | undefined;
  /** Called with the tab's id and the id of the action chosen from its menu, after the action's own `onPress`. */
  readonly onTabAction?: ((id: string, action: string) => void) | undefined;
  /** The spoken name of the dock and its tab list. Defaults to "Bottom dock" in the reader's language. */
  readonly label?: string | undefined;
  /** The height in pixels, head included, when the app owns it; pair it with `onSizeChange`. */
  readonly size?: number | undefined;
  /** The starting height when the dock owns it, and the height a double-click on its top edge goes back to. Defaults to 220. */
  readonly defaultSize?: number | undefined;
  /** The lowest height a resize reaches, in pixels. Defaults to 120. */
  readonly minSize?: number | undefined;
  /** The highest height a resize reaches, in pixels, such as 60 % of the main area. Defaults to 480. */
  readonly maxSize?: number | undefined;
  /** Called with the new height in pixels after each resize. */
  readonly onSizeChange?: ((size: number) => void) | undefined;
  /** True while the dock is folded to its head, when the app owns it; pair it with `onCollapsedChange`. */
  readonly isCollapsed?: boolean | undefined;
  /** True to start folded to the head, when the dock owns it. */
  readonly defaultCollapsed?: boolean | undefined;
  /** Called with the new state when the collapse button folds or unfolds the dock. */
  readonly onCollapsedChange?: ((isCollapsed: boolean) => void) | undefined;
}
