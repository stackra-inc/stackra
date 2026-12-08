/**
 * Stackra file contract:
 * Purpose: proves the web TabHosts: a tab's menu in a strip that names its host offers "Move to" each other host (never
 *          its own) and reports the move with no index; an app that applies the moves with `moveTab` shows the tab in
 *          the other host; a strip outside TabHosts, or one that names no host, offers no "Move to".
 * Boundary: jsdom with real HeroUI and React Aria and the English catalogue. Dragging between hosts is proved in
 *           `editor-tabs-drag.test.tsx`.
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); ADR 0022 (test placement); WCAG 2.2 SC 2.5.7; STA-3811.
 */
// @vitest-environment jsdom
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";

import type { EditorTabItem } from "#contracts/types/editor-tab-item.type";
import type { TabHost } from "#contracts/types/tab-host.type";
import { moveTab } from "#core/functions/move-tab.function";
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

const openMenuOf = (name: string) =>
  fireEvent.contextMenu(screen.getByRole("tab", { name }), { clientX: 5, clientY: 5 });
const pick = (name: string | RegExp) => act(() => screen.getByRole("menuitem", { name }).click());
const tabsOf = (layout: Readonly<Record<string, readonly string[]>>, host: string) =>
  (layout[host] ?? []).flatMap((id) => TABS.filter((each) => each.id === id));
const namesIn = (list: string) =>
  within(screen.getByRole("tablist", { name: list }))
    .getAllByRole("tab")
    .map((each) => each.textContent);

/** Two hosts whose tabs the app keeps, applying each move with `moveTab`. */
function Layout() {
  const [layout, setLayout] = useState<Readonly<Record<string, readonly string[]>>>({
    main: ["readme", "notes"],
    side: ["plan"],
  });
  return (
    <TabHosts hosts={HOSTS} onMove={(move) => setLayout(moveTab(layout, move))}>
      <EditorTabs host="main" label="Workbench tabs" items={tabsOf(layout, "main")} />
      <EditorTabs host="side" label="Side panel tabs" items={tabsOf(layout, "side")} />
    </TabHosts>
  );
}

describe("TabHosts (web)", () => {
  it("offers Move to each other host in a tab's menu and reports the move", () => {
    const onMove = vi.fn();
    render(
      <TabHosts hosts={HOSTS} onMove={onMove}>
        <EditorTabs host="main" items={TABS.slice(0, 2)} />
        <EditorTabs host="side" items={TABS.slice(2)} />
      </TabHosts>,
    );
    openMenuOf("Notes");
    expect(screen.queryByRole("menuitem", { name: "Move to Workbench" })).toBeNull();
    pick("Move to Side panel");
    expect(onMove).toHaveBeenCalledWith({ tabId: "notes", from: "main", to: "side" });
  });

  it("shows the tab in the other host once the app applies the move", () => {
    render(<Layout />);
    openMenuOf("Notes");
    pick("Move to Side panel");
    expect(namesIn("Workbench tabs")).toEqual(["Readme"]);
    expect(namesIn("Side panel tabs")).toEqual(["Plan", "Notes"]);
  });

  it("offers no Move to outside TabHosts, or in a strip that names no host", () => {
    const { unmount } = render(<EditorTabs host="main" items={TABS} onClose={vi.fn()} />);
    openMenuOf("Notes");
    expect(screen.queryByRole("menuitem", { name: /Move to/u })).toBeNull();
    expect(screen.getByRole("menuitem", { name: /Close/u })).toBeTruthy();
    unmount();
    render(
      <TabHosts hosts={HOSTS} onMove={vi.fn()}>
        <EditorTabs items={TABS} onClose={vi.fn()} />
      </TabHosts>,
    );
    openMenuOf("Notes");
    expect(screen.queryByRole("menuitem", { name: /Move to/u })).toBeNull();
  });
});
