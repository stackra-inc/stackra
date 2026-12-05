/**
 * Stackra file contract:
 * Purpose: proves the collapsed form of the web Breadcrumbs (STA-3298): a trail of three or more steps collapses on a
 *          window narrower than `collapseBelow` (640 px by default, asked as `(max-width: 639px)`) and not on a wide
 *          one, never with two steps, always with `collapse="always"` and never with `collapse="never"`, and follows the
 *          window when it changes; the collapsed trail keeps the first step, a "show more" button named by the `ui`
 *          catalogue, and the current page, in that DOM order, so the tab order is the reading order; the button opens
 *          its menu from the keyboard with the hidden steps as named links, a step with `onPress` is pressed from it,
 *          and Escape closes it back onto the button; when the window crosses the threshold under a focused step that
 *          goes, focus moves to the button or the first hidden step (review L4), and stays on a step that stays; under
 *          `dir="rtl"` the order stays logical and the separator carries HeroUI's mirroring class.
 * Boundary: jsdom with real HeroUI and React Aria; jsdom has no `matchMedia`, so a stand-in answers the queries and
 *           reports changes, and it has no layout, so `scrollTo` is stubbed for the menu. Classes and attributes are
 *           checked, not looks.
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); ADR 0313; ADR 0022 (test placement); ADR 0060 (right-to-left); STA-3298;
 *                     WCAG 2.2 SC 1.4.10, 2.1.1, 2.4.3 and 4.1.2.
 */
// @vitest-environment jsdom
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";

import type { BreadcrumbItem } from "#contracts/types/breadcrumb-item.type";
import { Breadcrumbs } from "#react/breadcrumbs/breadcrumbs";

const TRAIL: readonly BreadcrumbItem[] = [
  { id: "home", label: "Home", href: "/" },
  { id: "settings", label: "Settings", href: "/settings" },
  { id: "team", label: "Team", href: "/settings/team" },
  { id: "roles", label: "Roles" },
];

/** The width the stand-in window has, and the listeners of each query it answered. */
let width = 1024;
const listeners = new Set<() => void>();

/** Whether a `(max-width: Npx)` query matches the stand-in width. */
const matchesAt = (query: string) => {
  const max = /\(max-width: (\d+)px\)/.exec(query)?.[1];
  return max !== undefined && width <= Number(max);
};

/** Sets the stand-in window's width and tells every listener, as a resized window does. */
function resize(next: number): void {
  width = next;
  act(() => {
    for (const listener of listeners) listener();
  });
}

beforeAll(() => {
  // jsdom has no layout; the menu scrolls its focused item into view.
  Object.defineProperty(Element.prototype, "scrollTo", {
    value: () => undefined,
    configurable: true,
  });
});

afterAll(() => {
  Reflect.deleteProperty(Element.prototype, "scrollTo");
});

beforeEach(() => {
  width = 1024;
  listeners.clear();
  vi.stubGlobal(
    "matchMedia",
    vi.fn((query: string) => ({
      get matches() {
        return matchesAt(query);
      },
      media: query,
      addEventListener: (_: string, listener: () => void) => listeners.add(listener),
      removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
    })),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

/** The "show more" button, when the trail is collapsed. */
const moreButton = () => screen.queryByRole("button", { name: "Show more breadcrumbs" });

describe("Breadcrumbs collapsed form (web)", () => {
  it("collapses below the threshold only: 639 px collapses, 640 px keeps the full trail", () => {
    width = 640;
    const { unmount } = render(<Breadcrumbs items={TRAIL} />);
    expect(matchMedia).toHaveBeenCalledWith("(max-width: 639px)");
    expect(moreButton()).toBeNull();
    expect(screen.getAllByRole("listitem")).toHaveLength(4);
    unmount();
    width = 639;
    render(<Breadcrumbs items={TRAIL} />);
    expect(moreButton()).toBeTruthy();
    expect(screen.getAllByRole("listitem")).toHaveLength(3);
    expect(screen.getByRole("navigation").hasAttribute("data-collapsed")).toBe(true);
  });

  it("takes the caller's threshold and follows the window as it changes", () => {
    render(<Breadcrumbs items={TRAIL} collapseBelow={1024} />);
    expect(matchMedia).toHaveBeenCalledWith("(max-width: 1023px)");
    expect(moreButton()).toBeNull();
    resize(900);
    expect(moreButton()).toBeTruthy();
    resize(1200);
    expect(moreButton()).toBeNull();
  });

  it("never collapses two steps, always with collapse=always, never with collapse=never", () => {
    width = 320;
    const { rerender } = render(<Breadcrumbs items={TRAIL.slice(0, 2)} />);
    expect(moreButton()).toBeNull();
    rerender(<Breadcrumbs items={TRAIL} collapse="never" />);
    expect(moreButton()).toBeNull();
    width = 1600;
    rerender(<Breadcrumbs items={TRAIL} collapse="always" />);
    expect(moreButton()).toBeTruthy();
  });

  it("keeps the first step, the button and the current page in reading order, and the landmark named", () => {
    render(<Breadcrumbs items={TRAIL} collapse="always" />);
    const nav = screen.getByRole("navigation", { name: "Breadcrumbs" });
    const home = within(nav).getByRole("link", { name: "Home" });
    const more = within(nav).getByRole("button", { name: "Show more breadcrumbs" });
    const current = within(nav).getByText("Roles");
    // DOM order is the tab order and the reading order: Home, then the button, then the current page.
    expect(home.compareDocumentPosition(more) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(more.compareDocumentPosition(current) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(current.closest("[aria-current='page']")).toBeTruthy();
    expect(within(nav).queryByRole("link", { name: "Settings" })).toBeNull();
    // The ellipsis is decoration; the button's name is the catalogue's phrase.
    expect(within(more).getByText("…").getAttribute("aria-hidden")).toBe("true");
    expect(more.getAttribute("aria-haspopup")).toBeTruthy();
  });

  it("opens from the keyboard with the hidden steps as named links, and Escape returns to the button", async () => {
    render(<Breadcrumbs items={TRAIL} collapse="always" />);
    const more = moreButton() as HTMLElement;
    act(() => more.focus());
    fireEvent.keyDown(more, { key: "Enter" });
    const menu = await screen.findByRole("menu");
    const items = within(menu).getAllByRole("menuitem");
    expect(items.map((item) => item.textContent)).toEqual(["Settings", "Team"]);
    expect(items[0]?.getAttribute("href")).toBe("/settings");
    expect(more.getAttribute("aria-expanded")).toBe("true");
    fireEvent.keyDown(document.activeElement as Element, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
    // React Aria hands focus back once the popover has gone, a frame after Escape.
    await waitFor(() => expect(document.activeElement).toBe(more));
  });

  it("moves focus to the button when the trail collapses under a focused middle step", async () => {
    render(<Breadcrumbs items={TRAIL} />);
    const team = screen.getByRole("link", { name: "Team" });
    act(() => team.focus());
    resize(600);
    // React Aria draws the new form a pass later; focus follows once it is there.
    await waitFor(() => expect(document.activeElement).toBe(moreButton()));
  });

  it("moves focus to the first hidden step when the trail expands under the focused button", async () => {
    width = 600;
    render(<Breadcrumbs items={TRAIL} />);
    act(() => (moreButton() as HTMLElement).focus());
    resize(1000);
    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getByRole("link", { name: "Settings" })),
    );
  });

  it("leaves focus alone when it is on a step that stays", async () => {
    render(<Breadcrumbs items={TRAIL} />);
    const home = screen.getByRole("link", { name: "Home" });
    act(() => home.focus());
    resize(600);
    await waitFor(() => expect(moreButton()).toBeTruthy());
    expect(document.activeElement).toBe(home);
  });

  it("presses a hidden step that has only onPress", async () => {
    const onPress = vi.fn();
    render(
      <Breadcrumbs
        collapse="always"
        items={[
          { id: "home", label: "Home", href: "/" },
          { id: "drafts", label: "Drafts", onPress },
          { id: "draft", label: "Draft 7" },
        ]}
      />,
    );
    fireEvent.click(moreButton() as HTMLElement);
    fireEvent.click(await screen.findByRole("menuitem", { name: "Drafts" }));
    expect(onPress).toHaveBeenCalledOnce();
  });

  it("keeps the logical order right to left, with the mirrored separator after the button", () => {
    render(
      <div dir="rtl" lang="ar">
        <Breadcrumbs
          label="مسار التنقل"
          collapse="always"
          items={[
            { id: "home", label: "الرئيسية", href: "/" },
            { id: "orders", label: "الطلبات", href: "/orders" },
            { id: "order", label: "الطلب 1042" },
          ]}
        />
      </div>,
    );
    const nav = screen.getByRole("navigation", { name: "مسار التنقل" });
    const listItems = within(nav).getAllByRole("listitem");
    expect(listItems).toHaveLength(3);
    expect(
      within(listItems[0] as HTMLElement).getByRole("link", { name: "الرئيسية" }),
    ).toBeTruthy();
    const more = within(listItems[1] as HTMLElement).getByRole("button");
    // The separator after the button is HeroUI's, whose class turns it to point left in a right-to-left trail.
    expect(
      (listItems[1] as HTMLElement)
        .querySelector("[data-slot='breadcrumbs-separator']")
        ?.getAttribute("class"),
    ).toContain("breadcrumbs__separator");
    expect(more.getAttribute("aria-label")).toBe("Show more breadcrumbs");
    expect(within(listItems[2] as HTMLElement).getByText("الطلب 1042")).toBeTruthy();
  });
});
