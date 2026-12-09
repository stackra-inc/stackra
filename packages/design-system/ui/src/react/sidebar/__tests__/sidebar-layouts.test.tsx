/**
 * Stackra file contract:
 * Purpose: proves the web Sidebar's layouts and fold states (STA-3811): grouped by default, one column with the places
 *          under their headings and the open place's pages under it; two levels, a strip of the places beside the
 *          open place's pages with the user menu at the strip's foot; workspace, grouped with the Today card on top and
 *          nowhere else; every layout folded to the same 52 px strip with the places in the same order; a controlled
 *          fold state, reported, that the toggle folds back to the state it last folded to; a hidden sidebar that peeks
 *          while the pointer rests on its edge; the person's pin, controlled or kept under `storageKey` and marked
 *          `data-pinned`; compact 30 px rows with a code, a status heard after the label and quiet meta, all left out
 *          of the strip; resizing by keyboard between 200 and 480, mirrored in right-to-left, with a double click back to
 *          280; a strip that cannot resize toggling on a press; two levels in the phone drawer; and logical sides only.
 * Boundary: jsdom with real HeroUI and React Aria; the theme CSS is not loaded, so classes, styles and attributes are
 *           checked, not looks. `useBreakpoint` is replaced to choose the window width.
 * Runtime: browser
 * Governing contract: ADR 0022 (test placement); ADR 0317; ADR 0060 (right-to-left); STA-3811 (the owner's rail
 *          decision, 2026-12-09).
 */
// @vitest-environment jsdom
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import type { ReactElement } from "react";

import { SidebarLayout } from "#contracts/enums/sidebar-layout.enum";
import type { BreakpointState } from "#contracts/types/breakpoint-state.type";
import type { NavigationItem } from "#contracts/types/navigation-item.type";
import { Sidebar } from "#react/sidebar/sidebar";
import { SidebarProvider } from "#react/sidebar/sidebar-provider";
import { useSidebar } from "#react/sidebar/use-sidebar";

const screenSize: { current: BreakpointState } = {
  current: { breakpoint: "xl", sizeClass: "desktop" },
};
vi.mock("#react/use-breakpoint/use-breakpoint", () => ({
  useBreakpoint: () => screenSize.current,
}));

/** A home, then a heading over two places; the first holds the current page among its two pages. */
const PLACES: readonly NavigationItem[] = [
  // Icons the ui registry carries itself, so they draw without an app registry.
  { id: "home", label: "Home", href: "/", icon: "copy" },
  {
    id: "work",
    label: "Work",
    children: [
      {
        id: "notes",
        label: "Notes",
        href: "/notes",
        icon: "check",
        children: [
          { id: "draft", label: "Draft", href: "/notes/draft", isCurrent: true },
          { id: "shared", label: "Shared", href: "/notes/shared" },
        ],
      },
      { id: "lists", label: "Lists", href: "/lists" },
    ],
  },
];

/** A physical side or edge in a class list, which right-to-left would not mirror. */
const PHYSICAL =
  /(^|\s)-?(m|p)(l|r)-|(^|\s)-?(left|right)-|(^|\s)(border|rounded)-(l|r|tl|tr|bl|br)(\s|-|$)|(^|\s)text-(left|right)(\s|$)/u;

const press = (element: HTMLElement) => act(() => element.click());

/** The hrefs of the links a screen reader reaches, in order. */
const hrefsIn = (element: HTMLElement) =>
  within(element)
    .getAllByRole("link")
    .map((link) => link.getAttribute("href"));

/** A button that pins and unpins the sidebar around it. */
function PinButton(): ReactElement {
  const { isPinned, setPinned } = useSidebar();
  return (
    <button type="button" onClick={() => setPinned(!isPinned)}>
      {isPinned ? "Unpin" : "Pin"}
    </button>
  );
}

beforeEach(() => {
  screenSize.current = { breakpoint: "xl", sizeClass: "desktop" };
  window.localStorage.clear();
  Element.prototype.setPointerCapture = vi.fn();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("Sidebar layouts and fold states (web)", () => {
  it("is grouped by default: one column, the places under their headings, the open place's pages under it", () => {
    render(<Sidebar items={PLACES} defaultState="open" data-testid="sidebar" />);
    const root = screen.getByTestId("sidebar");
    expect(root.getAttribute("data-layout")).toBe("grouped");
    expect(root.getAttribute("data-fold")).toBe("open");
    expect(root.style.width).toBe("256px");
    expect(screen.getAllByRole("navigation")).toHaveLength(1);
    expect(screen.getByRole("group", { name: "Work" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Draft" }).getAttribute("aria-current")).toBe("page");
  });

  it("draws two levels: the places in a strip, the open place's pages beside it, the user menu at the strip's foot", () => {
    render(
      <Sidebar
        items={PLACES}
        layout="two-level"
        defaultState="open"
        endContent={<button type="button">Account</button>}
        data-testid="sidebar"
      />,
    );
    expect(screen.getByTestId("sidebar").style.width).toBe("308px");
    const strip = screen.getByRole("navigation", { name: "Main navigation" });
    expect(hrefsIn(strip)).toEqual(["/", "/notes", "/lists"]);
    expect(within(strip).getByRole("link", { name: "Notes" }).getAttribute("aria-current")).toBe(
      "page",
    );
    expect(within(strip).getByRole("button", { name: "Account" })).toBeTruthy();
    const pages = screen.getByRole("navigation", { name: "Notes" });
    expect(hrefsIn(pages)).toEqual(["/notes/draft", "/notes/shared"]);
    expect(document.querySelector('[data-slot="sidebar-footer"]')).toBeNull();
  });

  it("draws the Today card on top of the column in the workspace layout only, and never in the strip", () => {
    const card = <p>Today card</p>;
    const { rerender } = render(
      <Sidebar items={PLACES} layout="workspace" defaultState="open" todayCard={card} />,
    );
    const today = document.querySelector('[data-slot="sidebar-today"]');
    expect(today?.textContent).toBe("Today card");
    expect(today?.nextElementSibling?.getAttribute("data-slot")).toBe("sidebar-content");
    rerender(<Sidebar items={PLACES} layout="grouped" defaultState="open" todayCard={card} />);
    expect(document.querySelector('[data-slot="sidebar-today"]')).toBeNull();
    rerender(<Sidebar items={PLACES} layout="workspace" state="folded" todayCard={card} />);
    expect(document.querySelector('[data-slot="sidebar-today"]')).toBeNull();
  });

  it("folds every layout to the same 52 px strip, with the places in the same order and a way back open", () => {
    for (const layout of SidebarLayout) {
      const { unmount } = render(
        <Sidebar items={PLACES} layout={layout} state="folded" data-testid="sidebar" />,
      );
      const root = screen.getByTestId("sidebar");
      expect(root.style.width).toBe("52px");
      expect(root.getAttribute("data-fold")).toBe("folded");
      expect(hrefsIn(root)).toEqual(["/", "/notes", "/lists"]);
      expect(within(root).getByRole("button", { name: "Expand sidebar" })).toBeTruthy();
      unmount();
    }
  });

  it("follows a controlled fold state, reports each change, and folds back to the state it last folded to", () => {
    const onStateChange = vi.fn();
    const { rerender } = render(
      <Sidebar items={PLACES} state="hidden" onStateChange={onStateChange} data-testid="sidebar" />,
    );
    const root = screen.getByTestId("sidebar");
    expect(root.style.width).toBe("0px");
    expect(root.getAttribute("data-fold")).toBe("hidden");
    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "b", ctrlKey: true }));
    });
    expect(onStateChange).toHaveBeenLastCalledWith("open");
    expect(root.getAttribute("data-fold")).toBe("hidden");
    rerender(
      <Sidebar items={PLACES} state="open" onStateChange={onStateChange} data-testid="sidebar" />,
    );
    press(screen.getByRole("button", { name: "Collapse sidebar" }));
    expect(onStateChange).toHaveBeenLastCalledWith("hidden");
  });

  it("folds an uncontrolled open sidebar to the strip the first time", () => {
    const onStateChange = vi.fn();
    render(
      <Sidebar
        items={PLACES}
        defaultState="open"
        onStateChange={onStateChange}
        data-testid="sidebar"
      />,
    );
    press(screen.getByRole("button", { name: "Collapse sidebar" }));
    expect(onStateChange).toHaveBeenLastCalledWith("folded");
    expect(screen.getByTestId("sidebar").style.width).toBe("52px");
  });

  it("peeks a hidden sidebar over the page while the pointer rests on its edge", () => {
    vi.useFakeTimers();
    render(<Sidebar items={PLACES} state="hidden" data-testid="sidebar" />);
    const root = screen.getByTestId("sidebar");
    const panel = root.querySelector<HTMLElement>("[data-slot=sidebar-panel]") as HTMLElement;
    expect(root.querySelector("[data-slot=sidebar-peek-edge]")).not.toBeNull();
    expect(panel.hasAttribute("inert")).toBe(true);
    fireEvent.pointerEnter(root, { pointerType: "mouse" });
    act(() => vi.advanceTimersByTime(250));
    expect(panel.hasAttribute("inert")).toBe(false);
    expect(panel.className).toContain("z-(--z-dock)");
    fireEvent.pointerLeave(root, { pointerType: "mouse" });
    expect(panel.hasAttribute("inert")).toBe(true);
  });

  it("keeps the person's pin, reports it, marks it and keeps it under storageKey", () => {
    const onPinnedChange = vi.fn();
    const { unmount } = render(
      <Sidebar
        items={PLACES}
        storageKey="app"
        onPinnedChange={onPinnedChange}
        startContent={<PinButton />}
        data-testid="sidebar"
      />,
    );
    const root = screen.getByTestId("sidebar");
    expect(root.hasAttribute("data-pinned")).toBe(false);
    press(screen.getByRole("button", { name: "Pin" }));
    expect(root.getAttribute("data-pinned")).toBe("true");
    expect(onPinnedChange).toHaveBeenLastCalledWith(true);
    expect(window.localStorage.getItem("app:pinned")).toBe("true");
    unmount();
    render(
      <Sidebar items={PLACES} storageKey="app" startContent={<PinButton />} data-testid="again" />,
    );
    expect(screen.getByTestId("again").getAttribute("data-pinned")).toBe("true");
  });

  it("follows a controlled pin, and only reports a change", () => {
    const onPinnedChange = vi.fn();
    render(
      <Sidebar
        items={PLACES}
        isPinned
        onPinnedChange={onPinnedChange}
        startContent={<PinButton />}
        data-testid="sidebar"
      />,
    );
    press(screen.getByRole("button", { name: "Unpin" }));
    expect(onPinnedChange).toHaveBeenLastCalledWith(false);
    expect(screen.getByTestId("sidebar").getAttribute("data-pinned")).toBe("true");
  });

  it("draws compact 30 px rows with a code, a status heard after the label and quiet meta, left out of the strip", () => {
    const row = (
      <Sidebar.Content label="Projects">
        <Sidebar.Menu>
          <Sidebar.MenuItem
            label="Garden plan"
            href="/garden"
            code="GDN"
            meta="3"
            status={{ tone: "success", label: "Running" }}
          />
        </Sidebar.Menu>
      </Sidebar.Content>
    );
    const { rerender } = render(<Sidebar density="compact">{row}</Sidebar>);
    // The status word follows the label. jsdom trims its spoken " Running" and has no flex layout to space the row's
    // parts, so the name runs them together ("GDNGarden planRunning3") where a browser spaces them.
    const link = screen.getByRole("link", { name: /Garden plan\s*Running/u });
    expect(link.className).toContain("min-h-7.5");
    const code = link.querySelector('[data-slot="sidebar-menu-code"]');
    expect(code?.tagName).toBe("BDI");
    expect(code?.getAttribute("dir")).toBe("ltr");
    expect(code?.textContent).toBe("GDN");
    expect(link.querySelector('[data-slot="sidebar-menu-meta"]')?.textContent).toBe("3");
    expect(link.querySelector('[data-slot="status-indicator"]')?.getAttribute("data-tone")).toBe(
      "success",
    );
    rerender(
      <Sidebar density="compact" isCollapsed>
        {row}
      </Sidebar>,
    );
    expect(document.querySelector('[data-slot="sidebar-menu-code"]')).toBeNull();
    expect(document.querySelector('[data-slot="sidebar-menu-meta"]')).toBeNull();
    expect(document.querySelector('[data-slot="status-indicator"]')).toBeNull();
    expect(screen.getByRole("link", { name: "Garden plan" }).className).toContain("min-h-10");
  });

  it("resizes from its strip by keyboard between 200 and 480, mirrored in right-to-left, and a double click goes back to 280", () => {
    const onWidthChange = vi.fn();
    render(
      <Sidebar
        items={PLACES}
        isResizable
        defaultWidth={280}
        minWidth={200}
        maxWidth={480}
        onWidthChange={onWidthChange}
        data-testid="sidebar"
      />,
    );
    const handle = screen.getByRole("separator", { name: "Resize sidebar" });
    expect(handle.getAttribute("aria-valuenow")).toBe("280");
    expect(handle.getAttribute("aria-valuemin")).toBe("200");
    expect(handle.getAttribute("aria-valuemax")).toBe("480");
    fireEvent.keyDown(handle, { key: "ArrowRight" });
    expect(onWidthChange).toHaveBeenLastCalledWith(288);
    // Shift goes to the next of the steps 200, 280, 360 and 480.
    fireEvent.keyDown(handle, { key: "ArrowRight", shiftKey: true });
    expect(onWidthChange).toHaveBeenLastCalledWith(360);
    fireEvent.keyDown(handle, { key: "End" });
    expect(screen.getByTestId("sidebar").style.width).toBe("480px");
    fireEvent.keyDown(handle, { key: "Home" });
    expect(onWidthChange).toHaveBeenLastCalledWith(200);
    // In right-to-left the sidebar's end edge is on the left: moving the edge left widens it.
    handle.style.direction = "rtl";
    fireEvent.keyDown(handle, { key: "ArrowLeft" });
    expect(onWidthChange).toHaveBeenLastCalledWith(208);
    fireEvent.doubleClick(handle);
    expect(onWidthChange).toHaveBeenLastCalledWith(280);
    expect(screen.getByTestId("sidebar").getAttribute("data-collapsed")).toBeNull();
  });

  it("toggles from a press on a strip that cannot resize", () => {
    render(
      <Sidebar data-testid="sidebar">
        <Sidebar.Content label="Main" />
        <Sidebar.Rail />
      </Sidebar>,
    );
    const root = screen.getByTestId("sidebar");
    const strip = root.querySelector<HTMLElement>("[data-slot=sidebar-rail]") as HTMLElement;
    fireEvent.pointerDown(strip, { button: 0, pointerId: 1, clientX: 0 });
    fireEvent.pointerUp(strip, { pointerId: 1, clientX: 0 });
    expect(root.getAttribute("data-collapsed")).toBe("true");
  });

  it("moves two levels into the phone drawer, the strip beside the pages", () => {
    screenSize.current = { breakpoint: undefined, sizeClass: "phone" };
    render(
      <SidebarProvider layout="two-level" defaultState="open">
        <Sidebar items={PLACES} />
        <Sidebar.Trigger />
      </SidebarProvider>,
    );
    press(screen.getByRole("button", { name: "Open navigation" }));
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByRole("navigation", { name: "Main navigation" })).toBeTruthy();
    expect(within(dialog).getByRole("navigation", { name: "Notes" })).toBeTruthy();
  });

  it("uses logical sides only in every layout and fold state", () => {
    for (const layout of SidebarLayout) {
      for (const state of ["open", "folded", "hidden"] as const) {
        const { container, unmount } = render(
          <Sidebar
            items={PLACES}
            layout={layout}
            state={state}
            isResizable
            todayCard={<p>Day</p>}
          />,
        );
        const classes = [...container.querySelectorAll("[data-slot]")].map(
          (element) => element.getAttribute("class") ?? "",
        );
        for (const list of classes) expect(list).not.toMatch(PHYSICAL);
        unmount();
      }
    }
  });
});
