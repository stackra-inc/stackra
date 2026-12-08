/**
 * Stackra file contract:
 * Purpose: proves the web SidePanel's folded strip (STA-3811): in the strip state the panel takes no width and is inert
 *          while the strip at the end edge, named by the panel's label, holds its tabs, each named with its count; a
 *          tab's press shows that tab and opens the panel, moving focus into it; folding with focus inside hands focus
 *          to the strip, and the state is kept under `storageKey`; below the breakpoint the strip is shut and the
 *          launcher stands in for it; and the strip's sides are logical.
 * Boundary: jsdom with real HeroUI and React Aria; the theme CSS is not loaded, so attributes and styles are checked,
 *           not looks. `useBreakpoint` is replaced to choose the window width.
 * Runtime: browser
 * Governing contract: ADR 0022 (test placement); ADR 0060 (right-to-left); STA-3811 (the folded strip).
 */
// @vitest-environment jsdom
import { act, render, screen, within } from "@testing-library/react";
import type { ReactElement } from "react";

import type { BreakpointState } from "#contracts/types/breakpoint-state.type";
import { SidePanel } from "#react/side-panel/side-panel";
import type { SidePanelProps } from "#react/side-panel/side-panel.props";
import { useSidePanel } from "#react/side-panel/use-side-panel";

const screenSize: { current: BreakpointState } = {
  current: { breakpoint: "xl", sizeClass: "desktop" },
};
vi.mock("#react/use-breakpoint/use-breakpoint", () => ({
  useBreakpoint: () => screenSize.current,
}));

const press = (element: HTMLElement) => act(() => element.click());

/** A button inside the panel that folds it to its strip, as the app's own control would. */
function FoldButton(): ReactElement {
  const { setState } = useSidePanel();
  return (
    <button type="button" onClick={() => setState("strip")}>
      Fold
    </button>
  );
}

/** The panel, with a field and a fold button, and its strip of two tabs, the first with a count. */
function Page({
  onTab,
  ...props
}: Partial<SidePanelProps> & { readonly onTab?: (tab: string) => void }): ReactElement {
  return (
    <SidePanel label="Assistant" {...props}>
      <SidePanel.Inset>
        <button type="button">Page button</button>
      </SidePanel.Inset>
      <SidePanel.Panel>
        <SidePanel.Header>Recent</SidePanel.Header>
        <SidePanel.Body>
          <input aria-label="Ask" data-autofocus />
          <FoldButton />
        </SidePanel.Body>
      </SidePanel.Panel>
      <SidePanel.Strip>
        <SidePanel.StripItem label="Inbox" icon="copy" badge={5} onPress={() => onTab?.("inbox")} />
        <SidePanel.StripItem
          label="Notes"
          icon="check"
          badge={0}
          onPress={() => onTab?.("notes")}
        />
      </SidePanel.Strip>
      <SidePanel.Launcher title="Open assistant" />
    </SidePanel>
  );
}

beforeEach(() => {
  screenSize.current = { breakpoint: "xl", sizeClass: "desktop" };
  window.localStorage.clear();
});

describe("SidePanel strip (web)", () => {
  it("folds to a strip at the end edge: the panel takes no width and is inert, the strip names its tabs", () => {
    render(<Page defaultState="strip" />);
    const panel = screen.getByRole("complementary", { name: "Assistant", hidden: true });
    expect(panel.style.width).toBe("0px");
    expect(panel.hasAttribute("inert")).toBe(true);
    const strip = screen.getByRole("group", { name: "Assistant" });
    expect(within(strip).getByRole("button", { name: "Inbox (5)" })).toBeTruthy();
    expect(within(strip).getByRole("button", { name: "Notes" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Open assistant" })).toBeNull();
  });

  it("opens at a tab from the strip in one press, moving focus into the panel", () => {
    const onTab = vi.fn();
    const onStateChange = vi.fn();
    render(<Page defaultState="strip" onTab={onTab} onStateChange={onStateChange} />);
    const inbox = screen.getByRole("button", { name: "Inbox (5)" });
    act(() => inbox.focus());
    press(inbox);
    expect(onTab).toHaveBeenCalledWith("inbox");
    expect(onStateChange).toHaveBeenLastCalledWith("open");
    expect(screen.queryByRole("group", { name: "Assistant" })).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole("textbox", { name: "Ask" }));
  });

  it("hands focus to the strip when the panel folds with focus inside, and keeps the state under storageKey", () => {
    render(<Page defaultState="open" storageKey="assistant" />);
    const fold = screen.getByRole("button", { name: "Fold" });
    act(() => fold.focus());
    press(fold);
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Inbox (5)" }));
    expect(window.localStorage.getItem("assistant:state")).toBe("strip");
  });

  it("is shut below the breakpoint, where the launcher stands in for the strip", () => {
    screenSize.current = { breakpoint: "sm", sizeClass: "phone" };
    render(<Page state="strip" />);
    expect(screen.queryByRole("group", { name: "Assistant" })).toBeNull();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByRole("button", { name: "Open assistant" })).toBeTruthy();
  });

  it("sits on the logical end edge", () => {
    render(<Page defaultState="strip" />);
    const strip = screen.getByRole("group", { name: "Assistant" });
    expect(strip.className).toContain("border-s");
    expect(strip.className).not.toMatch(/(^|\s)(border-l|border-r|left-|right-)/u);
  });
});
