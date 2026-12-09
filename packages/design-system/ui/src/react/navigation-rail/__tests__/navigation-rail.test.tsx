/**
 * Stackra file contract:
 * Purpose: proves the web NavigationRail: a navigation landmark named "Main navigation" by default or by `label`; each
 *          place a 40 px link named by its label, with its count heard after it; the current place, and a place
 *          holding the current page, marked with `aria-current="page"` and a bar on the rail's start edge, and only
 *          them; a heading's places after a rule, with no rule first; the label and the keys in a tooltip on keyboard
 *          focus; the start content above the places, which fill the height, and the end content after them; a
 *          disabled place refused; a place's key pressing its link through the shortcut registry; and logical sides
 *          only, with the count on the icon's top-left corner in Arabic.
 * Boundary: jsdom with real HeroUI and React Aria; the theme CSS is not loaded, so classes and attributes are checked,
 *           not looks.
 * Runtime: browser
 * Governing contract: ADR 0022 (test placement); ADR 0317; ADR 0508; ADR 0060 (right-to-left); STA-3811.
 */
// @vitest-environment jsdom
import { ShortcutProvider } from "@stackra/shortcuts/react";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { I18nProvider } from "react-aria-components";

import type { NavigationItem } from "#contracts/types/navigation-item.type";
import { NavigationRail } from "#react/navigation-rail/navigation-rail";
import type { NavigationRailProps } from "#react/navigation-rail/navigation-rail.props";

/** Two places, then a heading over two more; the first of those holds the current page. */
const PLACES: readonly NavigationItem[] = [
  // Icons the ui registry carries itself, so they draw without an app registry.
  { id: "home", label: "Home", href: "/", icon: "copy" },
  { id: "inbox", label: "Inbox", href: "/inbox", icon: "check", badge: 5, shortcut: "g i" },
  {
    id: "work",
    label: "Work",
    children: [
      {
        id: "notes",
        label: "Notes",
        href: "/notes",
        children: [{ id: "draft", label: "Draft", href: "/notes/draft", isCurrent: true }],
      },
      { id: "lists", label: "Lists", href: "/lists" },
    ],
  },
];

/**
 * The Inbox place's name: its label, then its count. jsdom trims the badge's spoken " (5)" to "(5)" and has no layout
 * to space the two parts, so it reads "Inbox(5)" where a browser reads "Inbox (5)"; the order is what is proved.
 */
const INBOX = /^Inbox ?\(5\)$/u;

/** A physical side or edge in a class list, which right-to-left would not mirror. */
const PHYSICAL =
  /(^|\s)-?(m|p)(l|r)-|(^|\s)-?(left|right)-|(^|\s)(border|rounded)-(l|r|tl|tr|bl|br)(\s|-|$)|(^|\s)text-(left|right)(\s|$)/u;

/** Puts the page in keyboard modality, then focuses the element: React Aria shows a tooltip on keyboard focus only. */
function focusByKeyboard(element: HTMLElement) {
  fireEvent.keyDown(document.body, { key: "Tab" });
  act(() => element.focus());
}

describe("NavigationRail (web)", () => {
  it("is a navigation landmark named Main navigation by default, or by its label", () => {
    const { rerender } = render(<NavigationRail items={PLACES} />);
    expect(screen.getByRole("navigation", { name: "Main navigation" })).toBeTruthy();
    rerender(<NavigationRail items={PLACES} label="Places" />);
    expect(screen.getByRole("navigation", { name: "Places" })).toBeTruthy();
  });

  it("draws each place as a 40 px link named by its label, with its count heard after it", () => {
    render(<NavigationRail items={PLACES} />);
    const home = screen.getByRole("link", { name: "Home" });
    expect(home.getAttribute("href")).toBe("/");
    expect(home.className).toContain("size-10");
    expect(screen.getByRole("link", { name: INBOX }).getAttribute("href")).toBe("/inbox");
    expect(home.hasAttribute("data-navigation-item")).toBe(true);
  });

  it("marks the place that holds the current page with aria-current and a bar on the start edge, and only it", () => {
    render(<NavigationRail items={PLACES} />);
    const notes = screen.getByRole("link", { name: "Notes" });
    expect(notes.getAttribute("aria-current")).toBe("page");
    expect(document.querySelectorAll("[aria-current]")).toHaveLength(1);
    const markers = document.querySelectorAll('[data-slot="navigation-rail-marker"]');
    expect(markers).toHaveLength(1);
    expect(notes.contains(markers[0] ?? null)).toBe(true);
    expect(markers[0]?.getAttribute("aria-hidden")).toBe("true");
    expect(markers[0]?.className).toContain("-start-1.5");
  });

  it("draws a heading as a rule before its places, and keeps the places in order", () => {
    render(<NavigationRail items={PLACES} />);
    const rules = document.querySelectorAll('[data-slot="navigation-rail-rule"]');
    expect(rules).toHaveLength(1);
    expect(rules[0]?.getAttribute("aria-hidden")).toBe("true");
    expect(screen.queryByRole("link", { name: "Work" })).toBeNull();
    expect(screen.getAllByRole("link").map((link) => link.getAttribute("href"))).toEqual([
      "/",
      "/inbox",
      "/notes",
      "/lists",
    ]);
    expect(within(screen.getByRole("list")).getAllByRole("listitem")).toHaveLength(4);
    // A heading first in the list draws no rule above it.
    const { container } = render(<NavigationRail items={PLACES.slice(2)} label="Other" />);
    expect(container.querySelector('[data-slot="navigation-rail-rule"]')).toBeNull();
  });

  it("shows the label and the keys in a tooltip on keyboard focus", () => {
    render(<NavigationRail items={PLACES} />);
    expect(screen.queryByRole("tooltip")).toBeNull();
    focusByKeyboard(screen.getByRole("link", { name: INBOX }));
    expect(screen.getByRole("tooltip").textContent).toBe("InboxGI");
  });

  it("draws the start content above the places, which fill the height, and the end content after them", () => {
    render(
      <NavigationRail
        items={PLACES}
        startContent={<a href="/">Brand</a>}
        endContent={<NavigationRail.Item label="Help" icon="copy" href="/help" />}
      />,
    );
    const nav = screen.getByRole("navigation");
    const start = nav.querySelector('[data-slot="navigation-rail-start"]');
    const places = nav.querySelector('[data-slot="navigation-rail-places"]');
    const end = nav.querySelector('[data-slot="navigation-rail-end"]');
    expect(start?.nextElementSibling).toBe(places);
    expect(places?.nextElementSibling).toBe(end);
    expect(places?.className).toContain("flex-1");
    expect(within(end as HTMLElement).getByRole("link", { name: "Help" })).toBeTruthy();
    expect(nav.className).toContain("w-13");
  });

  it("refuses a disabled place: no href, announced disabled, not a navigation entry", () => {
    const onPress = vi.fn();
    render(
      <NavigationRail
        items={[{ id: "a", label: "Alpha", href: "/a", isDisabled: true, onPress }]}
      />,
    );
    const link = screen.getByRole("link", { name: "Alpha" });
    expect(link.hasAttribute("href")).toBe(false);
    expect(link.getAttribute("aria-disabled")).toBe("true");
    expect(link.hasAttribute("data-navigation-item")).toBe(false);
    act(() => link.click());
    expect(onPress).not.toHaveBeenCalled();
  });

  it("presses a place's link from its key, through the shortcut registry", () => {
    const onPress = vi.fn();
    render(
      <ShortcutProvider>
        <NavigationRail items={[{ id: "a", label: "Alpha", onPress, shortcut: "mod+1" }]} />
      </ShortcutProvider>,
    );
    act(() => {
      window.dispatchEvent(
        new KeyboardEvent("keydown", { code: "Digit1", key: "1", ctrlKey: true, bubbles: true }),
      );
    });
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("uses logical sides only, and puts the count on the icon's top-left corner in Arabic", () => {
    const { container } = render(
      <I18nProvider locale="ar">
        <NavigationRail items={PLACES} />
      </I18nProvider>,
    );
    expect(
      container.querySelector('[data-slot="badge"]')?.classList.contains("badge--top-left"),
    ).toBe(true);
    const classes = [...container.querySelectorAll('[data-slot^="navigation-rail"]')].map(
      (element) => element.getAttribute("class") ?? "",
    );
    expect(classes.length).toBeGreaterThan(0);
    for (const list of classes) expect(list).not.toMatch(PHYSICAL);
  });

  it("refuses a raw aria-label at the type level", () => {
    // @ts-expect-error: the landmark's name is `label`, not `aria-label`
    const refused: NavigationRailProps = { items: PLACES, "aria-label": "x" };
    expect(refused.items).toBe(PLACES);
  });
});
