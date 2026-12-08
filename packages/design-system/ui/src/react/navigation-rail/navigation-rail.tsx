/**
 * Stackra file contract:
 * Purpose: the web `NavigationRail`: the 52 px column of an app's top places on the inline-start edge. From the top: the
 *          `startContent` (a 32 px logo tile), the places drawn from `items` as 40 px icon buttons (up to nine, a
 *          heading's places after a rule; the list scrolls in a short window), the space that is left, and the
 *          `endContent` at the bottom (the person's 32 px avatar button, or a `NavigationRail.Item` or two for help and
 *          settings). It is one `nav` landmark, named by `label`. It is the strip every Sidebar layout folds to, and the
 *          first level of the two-level layout.
 * Boundary: HeroUI has no rail; this is a `nav` holding a list of `NavigationRail.Item`s on theme tokens, on the page's
 *           background and ruled off at its end edge. It never reads the router: the app sets `isCurrent`, and a place
 *           whose children hold the current page is lit too. A Sidebar with `layout="two-level"` draws one from its
 *           own `items`, and a composed Sidebar takes one as `rail`: the column then folds to it, and both move into the
 *           drawer on a narrow window; alone, it goes in AppShell's `sidebar`. Web only: on a phone there is no rail,
 *           and the places are the native TabBar while the sections are the native Sidebar in AppShell's sheet. Every
 *           side is logical, so in right-to-left the rail sits on the right.
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); ADR 0303 (decisions 1 and 7); ADR 0317 (decisions 1 and 4); ADR 0060
 *          (right-to-left); ADR 0469 (clean-room); WCAG 2.2 SC 1.3.1, 1.4.1, 2.4.1 and 4.1.2; STA-3811.
 */
import { cn } from "@heroui/react";
import type { ReactElement } from "react";

import type { NavigationItem } from "#contracts/types/navigation-item.type";
import { NAVIGATION_RAIL_KEYS } from "#core/constants/navigation-rail-keys.constant";
import { currentStateOf } from "#core/functions/current-state-of.function";
import { isNavigationHeading } from "#core/functions/is-navigation-heading.function";
import { useUiText } from "#react/hooks/use-ui-text";
import { NavigationRailItem } from "#react/navigation-rail/navigation-rail-item";
import type { NavigationRailProps } from "#react/navigation-rail/navigation-rail.props";

/** One place as a list item of the rail. */
const placeOf = (item: NavigationItem): ReactElement => (
  <li key={item.id}>
    <NavigationRailItem
      label={item.label}
      icon={item.icon}
      href={item.href}
      onPress={item.onPress}
      isCurrent={currentStateOf(item) !== "none"}
      isDisabled={item.isDisabled}
      badge={item.badge}
      shortcut={item.shortcut}
    />
  </li>
);

/**
 * The rail's list items: a place for each top-level entry, and for a heading a rule (none before the first) and then
 * its places, as the folded Sidebar draws its groups.
 */
const listOf = (items: readonly NavigationItem[]): readonly ReactElement[] =>
  items.flatMap((item, index) =>
    isNavigationHeading(item)
      ? [
          ...(index === 0
            ? []
            : [
                <li
                  key={`${item.id}:rule`}
                  aria-hidden="true"
                  data-slot="navigation-rail-rule"
                  className="my-1 w-8 shrink-0 border-t border-separator"
                />,
              ]),
          ...(item.children ?? []).map(placeOf),
        ]
      : [placeOf(item)],
  );

/** The rail root. */
// oxlint-disable-next-line react/only-export-components -- the compound is Object.assign(Root, parts), so the export is the root function, which React Refresh takes as a component; the boundary holds (rule-gap B-6)
function NavigationRailRoot({
  items,
  label,
  startContent,
  endContent,
  className,
  ...rest
}: NavigationRailProps): ReactElement {
  const t = useUiText();
  return (
    <nav
      {...rest}
      aria-label={label ?? t(NAVIGATION_RAIL_KEYS.ui.navigation_rail.label)}
      data-slot="navigation-rail"
      className={cn(
        // 52 px: a 40 px button and 6 px on each side, where the current place's bar sits.
        "flex h-full w-13 shrink-0 flex-col items-center gap-2 border-e border-separator bg-background py-2",
        className,
      )}
    >
      {startContent === undefined ? null : (
        <div data-slot="navigation-rail-start" className="grid shrink-0 place-items-center">
          {startContent}
        </div>
      )}
      {/* The places take the height that is left, which pushes the end content to the bottom. */}
      <ul
        data-slot="navigation-rail-places"
        className="flex min-h-0 w-full flex-1 flex-col items-center gap-1 overflow-y-auto"
      >
        {listOf(items)}
      </ul>
      {endContent === undefined ? null : (
        <div data-slot="navigation-rail-end" className="flex shrink-0 flex-col items-center gap-1">
          {endContent}
        </div>
      )}
    </nav>
  );
}

/** The parts of the compound. */
interface NavigationRailParts {
  /** One place: a 40 px icon link with its tooltip, count and current mark; for an extra entry in `endContent`. */
  readonly Item: typeof NavigationRailItem;
}

/**
 * The narrow column of an app's top places. Draw it from `items`, with a logo tile in `startContent` and the avatar
 * button in `endContent`. A Sidebar with `layout="two-level"` draws one itself; a composed Sidebar takes it as `rail`.
 */
export const NavigationRail: typeof NavigationRailRoot & NavigationRailParts = Object.assign(
  NavigationRailRoot,
  { Item: NavigationRailItem },
);
