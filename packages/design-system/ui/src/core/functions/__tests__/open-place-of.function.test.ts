/**
 * Stackra file contract:
 * Purpose: proves `openPlaceOf` and `isNavigationHeading`: a heading is an entry that leads nowhere and has children;
 *          the open place is a top-level entry or an entry under a heading that is the current page or holds it, and
 *          there is none when nothing is current.
 * Boundary: pure functions; no DOM.
 * Runtime: node
 * Governing contract: ADR 0022 (test placement); STA-3811 (the two-level layout).
 */
import type { NavigationItem } from "#contracts/types/navigation-item.type";
import { isNavigationHeading } from "#core/functions/is-navigation-heading.function";
import { openPlaceOf } from "#core/functions/open-place-of.function";

/** A home, then a heading over two places, the second holding the current page. */
const ITEMS: readonly NavigationItem[] = [
  { id: "home", label: "Home", href: "/" },
  {
    id: "work",
    label: "Work",
    children: [
      { id: "notes", label: "Notes", href: "/notes" },
      {
        id: "lists",
        label: "Lists",
        href: "/lists",
        children: [{ id: "today", label: "Today", href: "/lists/today", isCurrent: true }],
      },
    ],
  },
];

describe("isNavigationHeading", () => {
  it("is true for an entry that leads nowhere and has children, and false otherwise", () => {
    expect(isNavigationHeading(ITEMS[1] as NavigationItem)).toBe(true);
    expect(isNavigationHeading(ITEMS[0] as NavigationItem)).toBe(false);
    expect(
      isNavigationHeading({ id: "a", label: "A", onPress: () => undefined, children: [] }),
    ).toBe(false);
    expect(isNavigationHeading({ id: "b", label: "B", children: [] })).toBe(false);
  });
});

describe("openPlaceOf", () => {
  it("finds the place under a heading that holds the current page", () => {
    expect(openPlaceOf(ITEMS)?.id).toBe("lists");
  });

  it("finds a top-level place that is the current page itself", () => {
    expect(openPlaceOf([{ id: "home", label: "Home", href: "/", isCurrent: true }])?.id).toBe(
      "home",
    );
  });

  it("finds none when nothing is current", () => {
    expect(openPlaceOf([{ id: "home", label: "Home", href: "/" }])).toBeUndefined();
  });
});
