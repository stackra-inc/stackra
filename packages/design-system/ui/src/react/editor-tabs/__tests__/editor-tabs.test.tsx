/**
 * Stackra file contract:
 * Purpose: proves the web EditorTabs: a named tab list (or "Open tabs") with one tab per item, the unsaved one named
 *          so with its dot hidden from assistive tech; a named close button per tab outside the tab list and out of the
 *          tab order; the first tab selected by default with the content in its panel, controlled or not; the arrows,
 *          Home and End; closing from the close button, Delete, Backspace and the middle button, with the hint as the
 *          tab's description and the neighbour selected and focused; moving with Alt and the arrows (mirrored right to
 *          left) and saying where; the "+" and the app's actions; the empty state; the "All tabs" menu while the tabs
 *          overflow; a tab's menu from a right-click or Shift+F10, and the browser's own menu off the tabs; and the
 *          root's props and ref. Dragging is proved in `editor-tabs-drag.test.tsx`.
 * Boundary: jsdom with real HeroUI and React Aria and the English catalogue; there is no layout, so the overflow is
 *           stood in for.
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); ADR 0022 (test placement); WAI-ARIA 1.2 tabs pattern; STA-3811.
 */
// @vitest-environment jsdom
import { act, fireEvent, render, screen } from "@testing-library/react";
import { createRef, useState } from "react";
import { I18nProvider } from "react-aria-components";

import type { EditorTabItem } from "#contracts/types/editor-tab-item.type";
import type { EditorTabsContractProps } from "#contracts/types/editor-tabs-contract-props.type";
import { selectionAfterClose } from "#core/functions/selection-after-close.function";
import { EditorTabs } from "#react/editor-tabs/editor-tabs";
import type { EditorTabsProps } from "#react/editor-tabs/editor-tabs.props";

const TABS: readonly EditorTabItem[] = [
  { id: "readme", label: "Readme" },
  { id: "notes", label: "Notes", isUnsaved: true },
  { id: "plan", label: "Plan" },
];

const tab = (name: string | RegExp) => screen.getByRole("tab", { name });
const names = () => screen.getAllByRole("tab").map((each) => each.textContent);
const selected = () =>
  screen
    .getAllByRole("tab")
    .filter((each) => each.getAttribute("aria-selected") === "true")
    .map((each) => each.textContent);
const key = (element: HTMLElement, pressed: string, init: Record<string, unknown> = {}) => {
  act(() => element.focus());
  fireEvent.keyDown(element, { key: pressed, ...init });
};
const press = (element: HTMLElement) => act(() => element.click());
const required = <T,>(value: T | null | undefined): T => {
  if (value === null || value === undefined) throw new Error("missing element");
  return value;
};
/** A workbench that owns its tabs and selection, as an app does. */
function Workbench(props: Partial<EditorTabsProps>) {
  const [tabs, setTabs] = useState(TABS);
  const [selection, setSelection] = useState<readonly string[]>(["readme"]);
  return (
    <EditorTabs
      items={tabs}
      selectedKeys={selection}
      onSelectionChange={setSelection}
      onClose={(id) => {
        setSelection(selectionAfterClose(tabs, id, selection));
        setTabs(tabs.filter((each) => each.id !== id));
      }}
      onReorder={(ids) => setTabs(ids.flatMap((id) => tabs.filter((each) => each.id === id)))}
      {...props}
    >
      {`Content of ${selection[0] ?? "nothing"}`}
    </EditorTabs>
  );
}

/** Calls back at once for the strip it is given, and stays quiet for everything else. */
class ObserverStandIn {
  readonly callback: ResizeObserverCallback;

  constructor(callback: ResizeObserverCallback) {
    this.callback = callback;
  }

  observe(target: Element) {
    if (target.getAttribute("data-slot") === "editor-tabs-scroller") this.callback([], this);
  }

  unobserve() {}

  disconnect() {}
}

describe("EditorTabs (web)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    Reflect.deleteProperty(HTMLElement.prototype, "scrollWidth");
    Reflect.deleteProperty(HTMLElement.prototype, "clientWidth");
  });

  it("is a tab list named Open tabs, or by its label, with the unsaved tab named so and its dot hidden", () => {
    const { rerender } = render(<EditorTabs items={TABS} />);
    expect(screen.getByRole("tablist", { name: "Open tabs" })).toBeTruthy();
    expect(names()).toEqual(["Readme", "Notes", "Plan"]);
    const notes = tab("Notes, unsaved changes");
    const dot = required(notes.querySelector('[data-slot="editor-tab-unsaved"]'));
    expect(dot.getAttribute("aria-hidden")).toBe("true");
    expect(tab("Readme").querySelector('[data-slot="editor-tab-unsaved"]')).toBeNull();
    rerender(<EditorTabs items={TABS} label="Files" />);
    expect(screen.getByRole("tablist", { name: "Files" })).toBeTruthy();
  });

  it("draws a named close button per tab outside the tab list and out of the tab order, only with onClose", () => {
    const { rerender } = render(<EditorTabs items={TABS} />);
    expect(screen.queryByRole("button", { name: "Close Readme" })).toBeNull();
    rerender(<EditorTabs items={TABS} onClose={vi.fn()} />);
    const close = screen.getByRole("button", { name: "Close Readme" });
    expect(screen.getByRole("tablist").contains(close)).toBe(false);
    expect(close.getAttribute("tabindex")).toBe("-1");
    expect(screen.getByRole("button", { name: "Close Notes" })).toBeTruthy();
  });

  it("selects the first tab by default and draws the content in its panel", () => {
    render(<EditorTabs items={TABS}>Readme content</EditorTabs>);
    expect(selected()).toEqual(["Readme"]);
    expect(screen.getByRole("tabpanel", { name: "Readme" }).textContent).toBe("Readme content");
  });

  it("follows selectedKeys and reports a picked tab as a list of one id", () => {
    const onSelectionChange = vi.fn();
    render(
      <EditorTabs items={TABS} selectedKeys={["plan"]} onSelectionChange={onSelectionChange} />,
    );
    expect(selected()).toEqual(["Plan"]);
    press(tab("Readme"));
    expect(onSelectionChange).toHaveBeenLastCalledWith(["readme"]);
    expect(selected()).toEqual(["Plan"]);
  });

  it("moves and selects with the arrows, and jumps with Home and End", () => {
    render(<EditorTabs items={TABS} defaultSelectedKeys={["readme"]} />);
    key(tab("Readme"), "ArrowRight");
    expect(selected()).toEqual(["Notes"]);
    key(tab(/Notes/u), "End");
    expect(selected()).toEqual(["Plan"]);
    key(tab("Plan"), "Home");
    expect(selected()).toEqual(["Readme"]);
  });

  it("closes from the close button, Delete, Backspace and the middle button, and describes the keys", () => {
    const onClose = vi.fn();
    render(<EditorTabs items={TABS} onClose={onClose} onReorder={vi.fn()} />);
    press(screen.getByRole("button", { name: "Close Plan" }));
    expect(onClose).toHaveBeenLastCalledWith("plan");
    key(tab("Readme"), "Delete");
    expect(onClose).toHaveBeenLastCalledWith("readme");
    key(tab(/Notes/u), "Backspace");
    expect(onClose).toHaveBeenLastCalledWith("notes");
    onClose.mockClear();
    expect(fireEvent.mouseDown(tab("Plan"), { button: 1 })).toBe(false);
    fireEvent(tab("Plan"), new MouseEvent("auxclick", { bubbles: true, button: 1 }));
    expect(onClose).toHaveBeenCalledWith("plan");
    const described = required(tab("Readme").getAttribute("aria-describedby"))
      .split(" ")
      .map((id) => document.getElementById(id)?.textContent);
    expect(described).toEqual([
      "Delete closes the tab.",
      "Alt or Option with an arrow key moves it.",
    ]);
  });

  it("selects and focuses the neighbour when the selected tab closes, controlled or not", () => {
    const { unmount } = render(<Workbench />);
    press(tab(/Notes/u));
    expect(selected()).toEqual(["Notes"]);
    key(tab(/Notes/u), "Delete");
    expect(names()).toEqual(["Readme", "Plan"]);
    expect(selected()).toEqual(["Plan"]);
    expect(document.activeElement).toBe(tab("Plan"));
    unmount();
    const onSelectionChange = vi.fn();
    render(<EditorTabs items={TABS} onClose={vi.fn()} onSelectionChange={onSelectionChange} />);
    key(tab("Readme"), "Delete");
    expect(onSelectionChange).toHaveBeenLastCalledWith(["notes"]);
  });

  it("moves a tab with Alt and an arrow, keeps it focused and selected, and says where it went", () => {
    render(<Workbench />);
    key(tab("Readme"), "ArrowRight", { altKey: true });
    expect(names()).toEqual(["Notes", "Readme", "Plan"]);
    expect(selected()).toEqual(["Readme"]);
    expect(document.activeElement).toBe(tab("Readme"));
    expect(screen.getByRole("status").textContent).toBe("Readme moved to position 2 of 3");
  });

  it("mirrors Alt and the arrows right to left", () => {
    render(
      <I18nProvider locale="ar">
        <Workbench />
      </I18nProvider>,
    );
    key(tab("Readme"), "ArrowLeft", { altKey: true });
    expect(names()).toEqual(["Notes", "Readme", "Plan"]);
  });

  it("adds a tab from the plus button and holds the app's actions at the strip's end", () => {
    const onAdd = vi.fn();
    render(
      <EditorTabs items={TABS} onAdd={onAdd} actions={<button type="button">Split</button>} />,
    );
    press(screen.getByRole("button", { name: "New tab" }));
    expect(onAdd).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: "Split" })).toBeTruthy();
  });

  it("shows the empty state, with the plus button still there, while no tab is open", () => {
    render(<EditorTabs items={[]} onAdd={vi.fn()} emptyState={<p>No open tabs</p>} />);
    expect(screen.queryByRole("tablist")).toBeNull();
    expect(screen.getByText("No open tabs")).toBeTruthy();
    expect(screen.getByRole("button", { name: "New tab" })).toBeTruthy();
  });

  it("lists every tab in an All tabs menu while the tabs overflow, and selects the one picked", async () => {
    vi.stubGlobal("ResizeObserver", ObserverStandIn);
    Object.defineProperty(HTMLElement.prototype, "scrollWidth", {
      configurable: true,
      get: () => 600,
    });
    Object.defineProperty(HTMLElement.prototype, "clientWidth", {
      configurable: true,
      get: () => 300,
    });
    const onSelectionChange = vi.fn();
    render(<EditorTabs items={TABS} onSelectionChange={onSelectionChange} />);
    press(screen.getByRole("button", { name: "All tabs" }));
    press(await screen.findByRole("menuitemradio", { name: "Plan" }));
    expect(onSelectionChange).toHaveBeenLastCalledWith(["plan"]);
  });

  it("has no All tabs menu while the tabs fit", () => {
    render(<EditorTabs items={TABS} />);
    expect(screen.queryByRole("button", { name: "All tabs" })).toBeNull();
  });

  it("opens a tab's menu on a right-click or Shift+F10, to move the tab or close it", () => {
    render(<Workbench />);
    fireEvent.contextMenu(tab("Plan"), { clientX: 10, clientY: 10 });
    expect(screen.getByRole("menuitem", { name: "Move right" }).getAttribute("aria-disabled")).toBe(
      "true",
    );
    press(screen.getByRole("menuitem", { name: "Move left" }));
    expect(names()).toEqual(["Readme", "Plan", "Notes"]);
    key(tab("Readme"), "F10", { shiftKey: true });
    press(screen.getByRole("menuitem", { name: /Close/u }));
    expect(names()).toEqual(["Plan", "Notes"]);
  });

  it("leaves the browser's menu alone off the tabs", () => {
    render(<Workbench />);
    const scroller = required(
      document.querySelector<HTMLElement>('[data-slot="editor-tabs-scroller"]'),
    );
    expect(fireEvent.contextMenu(scroller)).toBe(true);
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("passes unknown props and the ref to its root", () => {
    const ref = createRef<HTMLDivElement>();
    const { container } = render(
      <EditorTabs ref={ref} items={TABS} data-testid="strip" className="mine" />,
    );
    const root = required(container.querySelector('[data-slot="editor-tabs"]'));
    expect(root.getAttribute("data-testid")).toBe("strip");
    expect(root.classList.contains("mine")).toBe(true);
    expect(ref.current).toBe(root);
  });

  it("types: extends the contract and refuses a selection mode", () => {
    expectTypeOf<EditorTabsProps>().toExtend<EditorTabsContractProps>();
    // Elements are made, not rendered: the point is what the compiler refuses.
    // @ts-expect-error a tab strip always holds exactly one selected tab
    void (<EditorTabs items={TABS} selectionMode="multiple" />);
  });
});
