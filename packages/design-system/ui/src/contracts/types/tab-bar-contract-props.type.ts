/**
 * Stackra file contract:
 * Purpose: the props every runtime's `TabBar` takes: the places it lists and the spoken name of the bar. A tab shows
 *          the item's icon, label and badge; the bar shows the first five items, the most a phone's tab bar holds.
 * Boundary: types only. The web form lists the same items below `md`, where the Sidebar's column is gone, and adds
 *           the web-only `position` and `variant` (ADR 0317 as amended on 2026-12-03, STA-3125). The bar
 *           never reads the router, so the selected tab is the item's `isCurrent`, and an item's `children` are left
 *           out: a phone tab is one level.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3, adapted forms); ADR 0303 (decisions 1 and 7); ADR 0317 (decisions 1, 3 and
 *          7, as amended on 2026-12-03); ADR 0060; WCAG 2.2 SC 1.3.1, 2.5.8 and 4.1.2; STA-3125.
 */
import type { LandmarkContractProps } from "#contracts/types/landmark-contract-props.type";
import type { NavigationItem } from "#contracts/types/navigation-item.type";

/** Props of the `TabBar` on every runtime. */
export interface TabBarContractProps extends LandmarkContractProps {
  /** The tabs, in order from the inline start; only the first five are drawn. */
  readonly items: readonly NavigationItem[];
}
