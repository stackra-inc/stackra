/**
 * Stackra file contract:
 * Purpose: `isNavigationHeading`, whether a navigation entry is only the heading of a group: it leads nowhere (no
 *          `href`, no `onPress`) and has entries under it. The Sidebar draws such an entry as a labelled group, and the
 *          NavigationRail as a rule before its places.
 * Boundary: a pure predicate over one entry; no React.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3: the same reading on web and native); ADR 0317 (decisions 1 and 3);
 *          STA-3811.
 */
import type { NavigationItem } from "#contracts/types/navigation-item.type";

/**
 * Whether the entry is a group heading.
 * @param item - the entry
 * @returns true when it has children and neither an `href` nor an `onPress`
 */
export function isNavigationHeading(item: NavigationItem): boolean {
  return item.href === undefined && item.onPress === undefined && (item.children?.length ?? 0) > 0;
}
