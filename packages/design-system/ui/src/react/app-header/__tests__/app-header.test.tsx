/**
 * Stackra file contract:
 * Purpose: proves the web AppHeader is a `header` element (the banner landmark outside `main`) that names itself only
 *          when given a `label`, draws its parts in the order start slot, title, search, end slot and user menu, keeps
 *          the search slot as the flexible gap so the end parts stay at the inline end, draws a string title as
 *          truncating semibold text and a node title as given, gives way first on a narrow bar (a node title shrinks to
 *          its minimum content with no `min-w-0` and no overflow class, a string title truncates), asks a search slot
 *          that holds a search for a `basis-24` with `shrink-20` and leaves an empty one (also `false`) as the `flex-1` gap, never
 *          shrinks the actions (STA-3103), draws no title slot without a title, never makes the title a heading,
 *          merges the caller's classes and passes unknown props through, and refuses `aria-label` at the type level.
 * Boundary: jsdom with real React; the theme CSS is not loaded and jsdom does no layout, so the classes that carry the
 *           narrow-bar fix are checked, not widths in pixels.
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); ADR 0317 (decisions 1, 4 and 5); ADR 0022 (test placement).
 */
// @vitest-environment jsdom
// @covers sta-350:FR-164
import { act, render, screen } from "@testing-library/react";

import { AppHeader } from "#react/app-header/app-header";
import type { AppHeaderProps } from "#react/app-header/app-header.props";

/** A header with every slot filled, each with its own marker text. */
function full(props: Partial<AppHeaderProps> = {}) {
  return (
    <AppHeader
      startContent={<button type="button">Open menu</button>}
      title="Acme"
      search={<input aria-label="Search" />}
      endContent={<button type="button">Notifications</button>}
      userMenu={<button type="button">Account</button>}
      {...props}
    />
  );
}

describe("AppHeader (web)", () => {
  it("is the banner landmark when it sits outside main", () => {
    render(full());
    const banner = screen.getByRole("banner");
    expect(banner.tagName).toBe("HEADER");
    expect(banner.hasAttribute("aria-label")).toBe(false);
  });

  it("takes the landmark's name from `label`", () => {
    render(full({ label: "Console top bar" }));
    expect(screen.getByRole("banner", { name: "Console top bar" })).toBeTruthy();
  });

  it("draws the parts in order: start slot, title, search, end slot, user menu", () => {
    render(full());
    const header = screen.getByRole("banner");
    const order = [...header.querySelectorAll("button, input, [data-slot='app-header-title']")].map(
      (node) => node.textContent || node.getAttribute("aria-label"),
    );
    expect(order).toEqual(["Open menu", "Acme", "Search", "Notifications", "Account"]);
  });

  it("keeps the search slot as the flexible gap, with or without a search", () => {
    const { container, rerender } = render(full());
    const slot = () => container.querySelector("[data-slot='app-header-search']");
    // With a search it grows into the spare room (`grow`); without one it is the `flex-1` gap.
    expect(slot()?.className).toContain("grow");
    expect(slot()?.querySelector("input")).toBeTruthy();
    rerender(full({ search: undefined }));
    expect(slot()?.className).toContain("flex-1");
    expect(slot()?.childElementCount).toBe(0);
  });

  it("draws a string title as truncating semibold text and a node title as given", () => {
    const { container, rerender } = render(full());
    const slot = () => container.querySelector("[data-slot='app-header-title']");
    expect(slot()?.className).toContain("truncate");
    expect(slot()?.className).toContain("font-semibold");
    rerender(full({ title: <img alt="Acme logo" src="/logo.svg" /> }));
    expect(slot()?.className).not.toContain("truncate");
    expect(screen.getByRole("img", { name: "Acme logo" })).toBeTruthy();
  });

  it("gives way first with a node title: it shrinks to its minimum content, is never clipped (STA-3103)", () => {
    const { container } = render(
      full({ title: <nav aria-label="Trail">Home / Settings / Billing</nav> }),
    );
    const classes = (
      container.querySelector("[data-slot='app-header-title']")?.className ?? ""
    ).split(" ");
    expect(classes).toContain("shrink-100");
    expect(classes).not.toContain("shrink-0");
    expect(classes).not.toContain("min-w-0");
    expect(classes.some((name) => name.startsWith("overflow-"))).toBe(false);
  });

  it("gives way first with a string title too, and truncates (STA-3103)", () => {
    const { container } = render(full());
    const classes = (
      container.querySelector("[data-slot='app-header-title']")?.className ?? ""
    ).split(" ");
    expect(classes).toContain("shrink-100");
    expect(classes).toContain("min-w-0");
    expect(classes).toContain("truncate");
  });

  it("asks the search slot for a 6rem basis that shrinks 20 times as readily as the start button (STA-3103)", () => {
    const { container } = render(full());
    const classes = (
      container.querySelector("[data-slot='app-header-search']")?.className ?? ""
    ).split(" ");
    expect(classes).toContain("basis-24");
    expect(classes).toContain("grow");
    // It gives way after the title (`shrink-100`) but far more readily than the start button (`shrink` 1).
    expect(classes).toContain("shrink-20");
    expect(classes).toContain("min-w-0");
    expect(classes).not.toContain("flex-1");
  });

  it("reserves no room for an empty search slot: nothing, null, false or an empty string (STA-3103)", () => {
    const { container, rerender } = render(full({ search: undefined }));
    const classes = () =>
      (container.querySelector("[data-slot='app-header-search']")?.className ?? "").split(" ");
    for (const empty of [undefined, null, false, ""] as const) {
      rerender(full({ search: empty }));
      expect(classes()).toContain("flex-1");
      expect(classes()).not.toContain("basis-24");
    }
  });

  it("never shrinks the actions (STA-3103)", () => {
    const { container } = render(full());
    expect(
      container.querySelector("[data-slot='app-header-actions']")?.className.split(" "),
    ).toContain("shrink-0");
  });

  it("draws no title slot and no end slot when they are left out", () => {
    const { container } = render(<AppHeader />);
    expect(container.querySelector("[data-slot='app-header-title']")).toBeNull();
    expect(container.querySelector("[data-slot='app-header-actions']")).toBeNull();
  });

  it("never makes the title a heading, because the page's h1 is PageHeader's", () => {
    render(full());
    expect(screen.queryByRole("heading")).toBeNull();
  });

  it("merges the caller's classes and passes unknown props through", () => {
    render(full({ className: "extra", id: "top", "data-testid": "bar" } as AppHeaderProps));
    const bar = screen.getByTestId("bar");
    expect(bar.id).toBe("top");
    expect(bar.className).toContain("extra");
    expect(bar.className).toContain("border-b");
  });

  it("refuses the raw `aria-label` at the type level", () => {
    // @ts-expect-error: `label` is the landmark's name, not `aria-label`
    const refused: AppHeaderProps = { "aria-label": "Top bar" };
    expect(refused).toBeTruthy();
  });

  it("is sticky and clear at the top in the transparent variant, then takes the bar's material on scroll", () => {
    const { container } = render(full({ variant: "transparent" }));
    const bar = container.querySelector("header");
    expect(bar?.className).toContain("sticky");
    expect(bar?.className).toContain("border-transparent");
    expect(bar?.className).not.toContain("material-role-nav-bar");
    act(() => {
      Object.defineProperty(window, "scrollY", { value: 120, configurable: true });
      window.dispatchEvent(new Event("scroll"));
    });
    expect(bar?.className).toContain("material-role-nav-bar");
    expect(bar?.className).toContain("border-separator");
    Object.defineProperty(window, "scrollY", { value: 0, configurable: true });
  });
});
