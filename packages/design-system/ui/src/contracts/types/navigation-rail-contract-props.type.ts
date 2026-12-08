/**
 * Stackra file contract:
 * Purpose: the props of the `NavigationRail`: the narrow column of an app's top places on the inline-start edge. It
 *          lists the places (each an icon whose label is its spoken name and its tooltip, with a count or flag and the
 *          current place marked), a node above them (the app's logo tile) and one below them (the person's avatar
 *          button). Beside a Sidebar it holds the first level of a two-level navigation: the place is chosen in the
 *          rail and its sections are listed in the side panel.
 * Boundary: types only. The places are `NavigationItem`s, the data a Sidebar, NavigationList and TabBar draw; the rail
 *           reads their first level, and a place's `children` belong to the side panel beside it. `startContent` is the
 *           top of the column and `endContent` its bottom. The rail is web only: on a phone there is no rail, and the
 *           places are the native TabBar while the side panel's sections are the native Sidebar in AppShell's sheet.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); ADR 0303 (decisions 1 and 7); ADR 0317 (decisions 1 and 4); WCAG 2.2 SC
 *          1.3.1, 1.4.1 and 4.1.2; STA-3811.
 */
import type { LandmarkContractProps } from "#contracts/types/landmark-contract-props.type";
import type { NavigationItem } from "#contracts/types/navigation-item.type";
import type { ShellSlotsContractProps } from "#contracts/types/shell-slots-contract-props.type";

/** Props of the NavigationRail. */
export interface NavigationRailContractProps
  extends LandmarkContractProps, ShellSlotsContractProps {
  /**
   * The places, in order, up to nine: each is an icon button named by its `label`, with its `badge`, `shortcut` and
   * `isCurrent`. A heading (children, no `href` or `onPress`) is a rule before its places. A place whose `children`
   * hold the current page is marked current too; its children are pages, which the rail does not draw.
   */
  readonly items: readonly NavigationItem[];
}
