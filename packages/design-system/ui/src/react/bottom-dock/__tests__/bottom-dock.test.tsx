/**
 * Stackra file contract:
 * Purpose: proves the web BottomDock: a region named "Bottom dock" (or its label) whose head is a tab list of the app's
 *          tabs, where a count above zero is drawn and worded in the tab's name and a zero count is neither; the first
 *          tab is selected by default and only the selected tab's panel is drawn, asked of the app by id; a press or the
 *          arrow keys select a tab and report its id, controlled or not, and a tab that leaves the list gives way to the
 *          first; the collapse button folds the dock to its head and back, controlled or not, dropping the splitter
 *          and hiding the body; the splitter on the top edge resizes the dock from 120 to 480 px by keyboard (Up and
 *          Down by 8 and never mirrored, Shift to the next step, Home and End to the ends), goes back to the starting
 *          height on a double-click, and by pointer lands on a step within 8 px; the app's actions are drawn, and a
 *          close button only with `onClose`; with `tabMenu`, a right-click on a tab or Shift+F10 on the focused one
 *          opens the app's menu for that tab ("Move to" another place) and reports the choice with the tab's id, while
 *          a tab with an empty menu, a click off the tabs or a dock without `tabMenu` leaves the browser's own menu.
 * Boundary: jsdom with real HeroUI and React Aria; the theme CSS is not loaded, so attributes and styles are checked,
 *           not looks.
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); ADR 0022 (test placement); WAI-ARIA 1.2 tabs and window splitter patterns;
 *          STA-3811 (the bottom dock).
 */
// @vitest-environment jsdom
import { act, fireEvent, render, screen } from "@testing-library/react";

import { BottomDock } from "#react/bottom-dock/bottom-dock";
import type { BottomDockProps } from "#react/bottom-dock/bottom-dock.props";

const TABS = [
  { id: "events", label: "Events" },
  { id: "problems", label: "Problems", count: 3 },
  { id: "output", label: "Output", count: 0 },
] as const;

/** The app's panel for a tab. */
const panel = (id: string) => <p>{`The ${id} panel`}</p>;

/** The app's menu of a tab: the other places it can move to; the "output" tab has none. */
const moveMenu = (id: string) =>
  id === "output"
    ? []
    : [
        {
          id: "move",
          title: "Move to",
          items: [
            { id: "right-panel", label: "Right panel" },
            { id: "workbench", label: "Workbench" },
          ],
        },
      ];

const dock = (props: Partial<BottomDockProps> = {}) =>
  render(<BottomDock tabs={TABS} renderPanel={panel} {...props} />);

const region = () => screen.getByRole("region", { name: "Bottom dock" });
const tab = (name: string) => screen.getByRole("tab", { name });
const edge = () => screen.getByRole("separator", { name: "Resize the dock" });
// Hidden tabs too: while a tab's menu is open, React Aria hides the rest of the page from assistive technology (the
// menu is modal), and the test still reads which tab is selected under it.
const selected = () =>
  screen
    .getAllByRole("tab", { hidden: true })
    .filter((each) => each.getAttribute("aria-selected") === "true")
    .map((each) => each.getAttribute("data-tab-id"));
const press = (element: HTMLElement) => act(() => element.click());
const key = (element: HTMLElement, pressed: string, shiftKey = false) => {
  act(() => element.focus());
  fireEvent.keyDown(element, { key: pressed, shiftKey });
};
const height = () => edge().getAttribute("aria-valuenow");

describe("BottomDock (web)", () => {
  it("is a named region whose head is a tab list of the app's tabs, with a count in its tab's name", () => {
    dock();
    expect(region().tagName).toBe("SECTION");
    const list = screen.getByRole("tablist", { name: "Bottom dock" });
    expect(screen.getAllByRole("tab").map((each) => each.getAttribute("data-tab-id"))).toEqual([
      "events",
      "problems",
      "output",
    ]);
    // A count above zero is a chip on the tab and is worded in its name; the chip itself is not read.
    const problems = tab("⁨Problems⁩, 3 items");
    expect(list.contains(problems)).toBe(true);
    expect(problems.textContent).toBe("Problems3");
    expect(problems.querySelector("[aria-hidden=true]")?.textContent).toBe("3");
    // A zero count draws nothing and the tab keeps its own words as its name.
    expect(tab("Output").textContent).toBe("Output");
    expect(tab("Events").getAttribute("aria-label")).toBeNull();
  });

  it("selects the first tab and draws only its panel, asking the app for it by id", () => {
    const renderPanel = vi.fn(panel);
    dock({ renderPanel });
    expect(selected()).toEqual(["events"]);
    expect(screen.getAllByRole("tabpanel")).toHaveLength(1);
    expect(screen.getByRole("tabpanel", { name: "Events" }).textContent).toBe("The events panel");
    expect(renderPanel.mock.calls.every(([id]) => id === "events")).toBe(true);
  });

  it("selects a tab on a press or with the arrow keys and reports its id", () => {
    const onSelectionChange = vi.fn();
    dock({ onSelectionChange });
    press(tab("Output"));
    expect(onSelectionChange).toHaveBeenLastCalledWith("output");
    expect(selected()).toEqual(["output"]);
    expect(screen.getByRole("tabpanel").textContent).toBe("The output panel");
    key(tab("Output"), "ArrowLeft");
    expect(selected()).toEqual(["problems"]);
    expect(onSelectionChange).toHaveBeenLastCalledWith("problems");
    expect(screen.getByRole("tabpanel").textContent).toBe("The problems panel");
  });

  it("starts from defaultSelectedId, follows selectedId, and gives way to the first tab when its tab leaves", () => {
    const first = dock({ defaultSelectedId: "problems" });
    expect(selected()).toEqual(["problems"]);
    first.unmount();
    const onSelectionChange = vi.fn();
    const { rerender } = dock({ selectedId: "output", onSelectionChange });
    press(tab("Events"));
    expect(onSelectionChange).toHaveBeenLastCalledWith("events");
    expect(selected()).toEqual(["output"]);
    // The app moved the selected tab to another host: the first tab takes its place.
    rerender(<BottomDock tabs={TABS.slice(0, 2)} renderPanel={panel} selectedId="output" />);
    expect(selected()).toEqual(["events"]);
    expect(screen.getByRole("tabpanel").textContent).toBe("The events panel");
  });

  it("folds to its head and back with the collapse button, dropping the splitter and hiding the body", () => {
    const onCollapsedChange = vi.fn();
    dock({ onCollapsedChange });
    const collapse = screen.getByRole("button", { name: "Collapse the dock" });
    expect(collapse.getAttribute("aria-expanded")).toBe("true");
    const body = document.getElementById(collapse.getAttribute("aria-controls") ?? "");
    expect(body?.hidden).toBe(false);
    expect(region().style.height).toBe("220px");
    fireEvent.click(collapse);
    expect(onCollapsedChange).toHaveBeenLastCalledWith(true);
    const expand = screen.getByRole("button", { name: "Expand the dock" });
    expect(expand.getAttribute("aria-expanded")).toBe("false");
    expect(body?.hidden).toBe(true);
    expect(region().style.height).toBe("");
    expect(region().getAttribute("data-collapsed")).toBe("true");
    expect(screen.queryByRole("separator")).toBeNull();
    // The head and its tabs stay.
    expect(screen.getAllByRole("tab")).toHaveLength(3);
    fireEvent.click(expand);
    expect(onCollapsedChange).toHaveBeenLastCalledWith(false);
    expect(region().style.height).toBe("220px");
    expect(height()).toBe("220");
  });

  it("follows isCollapsed when the app owns it", () => {
    const onCollapsedChange = vi.fn();
    const { rerender } = dock({ isCollapsed: true, onCollapsedChange });
    fireEvent.click(screen.getByRole("button", { name: "Expand the dock" }));
    expect(onCollapsedChange).toHaveBeenLastCalledWith(false);
    expect(screen.queryByRole("separator")).toBeNull();
    rerender(
      <BottomDock
        tabs={TABS}
        renderPanel={panel}
        isCollapsed={false}
        onCollapsedChange={onCollapsedChange}
      />,
    );
    expect(height()).toBe("220");
  });

  it("resizes from its top edge by keyboard, from 120 to 480, never mirrored", () => {
    const onSizeChange = vi.fn();
    dock({ onSizeChange });
    const handle = edge();
    expect(handle.getAttribute("aria-orientation")).toBe("horizontal");
    expect(handle.getAttribute("aria-controls")).toBe(region().id);
    expect(handle.getAttribute("aria-valuemin")).toBe("120");
    expect(handle.getAttribute("aria-valuemax")).toBe("480");
    expect(height()).toBe("220");
    // Up moves the top edge up, so the dock grows by 8; Down lowers it.
    key(handle, "ArrowUp");
    expect(height()).toBe("228");
    expect(region().style.height).toBe("228px");
    expect(onSizeChange).toHaveBeenLastCalledWith(228);
    key(handle, "ArrowDown");
    expect(height()).toBe("220");
    // Left and Right do nothing on an edge that runs across, and right-to-left changes nothing.
    key(handle, "ArrowRight");
    expect(height()).toBe("220");
    handle.style.direction = "rtl";
    key(handle, "ArrowUp");
    expect(height()).toBe("228");
    // Shift goes to the next step, and stays at the end.
    key(handle, "ArrowUp", true);
    expect(height()).toBe("360");
    key(handle, "ArrowUp", true);
    expect(height()).toBe("480");
    key(handle, "ArrowUp", true);
    expect(height()).toBe("480");
    key(handle, "ArrowDown", true);
    expect(height()).toBe("360");
    key(handle, "Home");
    expect(height()).toBe("120");
    key(handle, "End");
    expect(height()).toBe("480");
    // A double-click goes back to the starting height.
    fireEvent.doubleClick(handle);
    expect(height()).toBe("220");
    expect(onSizeChange).toHaveBeenLastCalledWith(220);
  });

  it("resizes by pointer, landing on a step within 8 px and held inside its range", () => {
    dock({ defaultSize: 200 });
    const handle = edge();
    handle.setPointerCapture = vi.fn();
    fireEvent.pointerDown(handle, { button: 0, clientY: 600, pointerId: 1 });
    // Up by 100: 300 is no step.
    fireEvent.pointerMove(handle, { clientY: 500, pointerId: 1 });
    expect(height()).toBe("300");
    // Up by 155: 355 is within 8 px of 360.
    fireEvent.pointerMove(handle, { clientY: 445, pointerId: 1 });
    expect(height()).toBe("360");
    // Far down: held at the lowest height.
    fireEvent.pointerMove(handle, { clientY: 900, pointerId: 1 });
    expect(region().style.height).toBe("120px");
    fireEvent.pointerUp(handle, { clientY: 900, pointerId: 1 });
    expect(height()).toBe("120");
  });

  it("follows size when the app owns it", () => {
    const onSizeChange = vi.fn();
    dock({ size: 300, onSizeChange });
    key(edge(), "ArrowUp");
    expect(onSizeChange).toHaveBeenLastCalledWith(308);
    expect(height()).toBe("300");
  });

  it("draws the app's actions, and a close button only with onClose", () => {
    const first = dock({
      actions: (
        <button type="button" aria-label="Clear the list">
          ×
        </button>
      ),
    });
    expect(screen.getByRole("button", { name: "Clear the list" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Close the dock" })).toBeNull();
    first.unmount();
    const onClose = vi.fn();
    dock({ onClose, label: "Activity" });
    expect(screen.getByRole("region", { name: "Activity" })).toBeTruthy();
    expect(screen.getByRole("tablist", { name: "Activity" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Close the dock" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("opens the app's menu of a tab on a right-click or Shift+F10 and reports the choice with the tab's id", () => {
    const onTabAction = vi.fn();
    dock({ tabMenu: moveMenu, onTabAction });
    // A right-click on a tab that is not selected opens its menu without selecting it.
    expect(fireEvent.contextMenu(tab("⁨Problems⁩, 3 items"))).toBe(false);
    expect(screen.getByRole("menu")).toBeTruthy();
    expect(selected()).toEqual(["events"]);
    act(() => screen.getByRole("menuitem", { name: /Right panel/ }).click());
    expect(onTabAction).toHaveBeenLastCalledWith("problems", "right-panel");
    expect(screen.queryByRole("menu")).toBeNull();
    // From the keyboard, the focused tab's menu.
    key(tab("Events"), "F10", true);
    act(() => screen.getByRole("menuitem", { name: /Workbench/ }).click());
    expect(onTabAction).toHaveBeenLastCalledWith("events", "workbench");
  });

  it("leaves the browser's own menu off a tab, on a tab with an empty menu, and without tabMenu", () => {
    const first = dock({ tabMenu: moveMenu });
    expect(fireEvent.contextMenu(tab("Output"))).toBe(true);
    expect(fireEvent.contextMenu(screen.getByRole("tablist"))).toBe(true);
    expect(screen.queryByRole("menu")).toBeNull();
    first.unmount();
    dock();
    expect(fireEvent.contextMenu(tab("Events"))).toBe(true);
    expect(screen.queryByRole("menu")).toBeNull();
  });
});
