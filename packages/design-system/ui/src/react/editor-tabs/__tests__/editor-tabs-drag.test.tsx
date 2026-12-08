/**
 * Stackra file contract:
 * Purpose: proves dragging in the web EditorTabs, on React Aria's drag and drop: a tab dropped in its own strip moves
 *          there (`onReorder`); a tab dropped on another host's strip under the same `TabHosts` moves to that host
 *          (`onMove`, with the place it was dropped); a strip with nowhere to send a tab draws no draggable tab.
 * Boundary: jsdom with real React Aria. jsdom has no DataTransfer and no layout, so a stand-in carries the drag and every
 *           tab's centre is 0, which puts each drop first.
 * Runtime: browser
 * Governing contract: ADR 0165 (React Aria on web); ADR 0022 (test placement); STA-3811.
 */
// @vitest-environment jsdom
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";

import type { EditorTabItem } from "#contracts/types/editor-tab-item.type";
import type { TabHost } from "#contracts/types/tab-host.type";
import { EditorTabs } from "#react/editor-tabs/editor-tabs";
import { TabHosts } from "#react/tab-hosts/tab-hosts";

const TABS: readonly EditorTabItem[] = [
  { id: "readme", label: "Readme" },
  { id: "notes", label: "Notes" },
  { id: "plan", label: "Plan" },
];

const HOSTS: readonly TabHost[] = [
  { id: "main", label: "Workbench" },
  { id: "side", label: "Side panel" },
];

/** A stand-in for the browser's DataTransfer, which jsdom lacks: React Aria's drag writes to it and its drop reads it. */
class TransferStandIn {
  readonly data = new Map<string, string>();

  readonly items = {
    add: (value: string, type: string) => {
      this.data.set(type, value);
    },
    [Symbol.iterator]: () =>
      [...this.data.keys()].map((type) => ({ kind: "string", type }))[Symbol.iterator](),
  };

  dropEffect = "none";

  effectAllowed = "all";

  get types(): readonly string[] {
    return [...this.data.keys()];
  }

  getData(type: string): string {
    return this.data.get(type) ?? "";
  }

  clearData(): void {
    this.data.clear();
  }

  setDragImage(): void {}
}

const required = <T,>(value: T | null | undefined): T => {
  if (value === null || value === undefined) throw new Error("missing element");
  return value;
};
const nextFrame = () =>
  new Promise((resolve) => {
    requestAnimationFrame(() => resolve(undefined));
  });
const labelIn = (root: HTMLElement, name: string) =>
  required(
    within(root)
      .getByRole("tab", { name })
      .querySelector<HTMLElement>('[data-slot="editor-tab-label"]'),
  );
const stripIn = (root: HTMLElement) =>
  required(root.querySelector<HTMLElement>('[data-slot="editor-tabs-scroller"]'));
const names = (root: HTMLElement) =>
  within(root)
    .getAllByRole("tab")
    .map((each) => each.textContent);

/** Drags `label` onto `strip` and drops it there, as the browser's drag and drop does. */
const dragOnto = async (label: HTMLElement, strip: HTMLElement) => {
  const at = { dataTransfer: new TransferStandIn(), clientX: 0, clientY: 0 };
  await act(async () => {
    fireEvent.dragStart(label, at);
    await nextFrame();
  });
  fireEvent.dragEnter(strip, at);
  fireEvent.dragOver(strip, at);
  fireEvent.drop(strip, at);
  fireEvent.dragEnd(label, at);
};

/** A strip that owns its order. */
function Strip() {
  const [tabs, setTabs] = useState(TABS);
  return (
    <EditorTabs
      items={tabs}
      data-testid="strip"
      onReorder={(ids) => setTabs(ids.flatMap((id) => tabs.filter((each) => each.id === id)))}
    />
  );
}

describe("EditorTabs dragging (web)", () => {
  it("moves a tab dropped in its own strip there", async () => {
    render(<Strip />);
    const root = screen.getByTestId("strip");
    await dragOnto(labelIn(root, "Plan"), stripIn(root));
    expect(names(root)).toEqual(["Plan", "Readme", "Notes"]);
  });

  it("moves a tab dropped on another host's strip to that host, at the place it was dropped", async () => {
    const onMove = vi.fn();
    render(
      <TabHosts hosts={HOSTS} onMove={onMove}>
        <EditorTabs host="main" items={TABS.slice(0, 2)} data-testid="main" />
        <EditorTabs host="side" items={TABS.slice(2)} data-testid="side" />
      </TabHosts>,
    );
    await dragOnto(
      labelIn(screen.getByTestId("main"), "Notes"),
      stripIn(screen.getByTestId("side")),
    );
    expect(onMove).toHaveBeenCalledWith({ tabId: "notes", from: "main", to: "side", index: 0 });
  });

  it("draws no draggable tab in a strip with nowhere to send it", () => {
    render(<EditorTabs items={TABS} data-testid="plain" />);
    expect(labelIn(screen.getByTestId("plain"), "Plan").getAttribute("draggable")).toBe("false");
  });
});
