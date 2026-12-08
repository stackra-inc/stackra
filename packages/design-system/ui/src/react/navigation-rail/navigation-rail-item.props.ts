/**
 * Stackra file contract:
 * Purpose: `NavigationRailItemProps`, the props of `NavigationRail.Item` in `navigation-rail-item.tsx`.
 * Boundary: types only; the component and the `./react` entry import it from here.
 * Runtime: browser
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0317; STA-3811.
 */
import type { NavigationItem } from "#contracts/types/navigation-item.type";

/**
 * Props of NavigationRail.Item: one place, with the fields a `NavigationItem` gives it (the label is its spoken name
 * and its tooltip), plus classes for the button.
 */
export type NavigationRailItemProps = Pick<
  NavigationItem,
  "label" | "icon" | "href" | "onPress" | "isCurrent" | "isDisabled" | "badge" | "shortcut"
> & {
  /** Extra classes for the 40 px button. */
  readonly className?: string | undefined;
};
