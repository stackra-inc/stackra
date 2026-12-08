/**
 * Stackra file contract:
 * Purpose: `openPlaceOf`, the place whose pages a two-level navigation lists: among the places (each top-level entry,
 *          with a heading's entries in its place), the first that is the current page or holds it.
 * Boundary: a pure function over the item tree; it reads the `isCurrent` flags the app set and never decides which
 *           place is current (ADR 0317 decision 3).
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); ADR 0317 (decisions 1 and 3); STA-3811 (the two-level layout).
 */
import type { NavigationItem } from "#contracts/types/navigation-item.type";
import { currentStateOf } from "#core/functions/current-state-of.function";
import { isNavigationHeading } from "#core/functions/is-navigation-heading.function";

/**
 * The open place of a navigation.
 * @param items - the navigation's top-level entries
 * @returns the place that is the current page or holds it, or undefined when none is current
 */
export function openPlaceOf(items: readonly NavigationItem[]): NavigationItem | undefined {
  return items
    .flatMap((item) => (isNavigationHeading(item) ? (item.children ?? []) : [item]))
    .find((place) => currentStateOf(place) !== "none");
}
