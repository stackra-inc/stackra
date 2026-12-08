/**
 * Stackra file contract:
 * Purpose: proves the web `Drawer.Header` places a `RecordPager` at the row's end, after the title column and before
 *          the close button, never inside the title column where its other children go.
 * Boundary: jsdom with real HeroUI and React Aria; the drawer opens by `defaultOpen`.
 * Runtime: browser
 * Governing contract: ADR 0022 (test placement); STA-3747 (the pager sits in the drawer header).
 */
// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { useState } from "react";

import { Button } from "#react/button/button";
import { Drawer } from "#react/drawer/drawer";
import { usePublishListOrder } from "#react/hooks/use-publish-list-order";
import { RecordPager } from "#react/record-pager/record-pager";

const IDS = ["o1", "o2", "o3"];

/** An order list and its record drawer, open on the second order. */
function OrderDrawer() {
  usePublishListOrder("drawer-pager", IDS);
  const [id, setId] = useState("o2");
  return (
    <Drawer trigger={<Button>Open</Button>} defaultOpen>
      <Drawer.Header>
        <Drawer.Title>Order details</Drawer.Title>
        <RecordPager list="drawer-pager" recordId={id} onMove={setId} />
        <Drawer.Close label="Close" />
      </Drawer.Header>
      <Drawer.Body>Body</Drawer.Body>
    </Drawer>
  );
}

/** Whether `later` comes after `earlier` in the document. */
const follows = (earlier: Node, later: Node) =>
  (earlier.compareDocumentPosition(later) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;

describe("Drawer.Header with a RecordPager (web)", () => {
  it("puts the pager at the row's end, outside the title column and before Close", () => {
    render(<OrderDrawer />);
    const pager = screen.getByRole("group", { name: "Records in this list" });
    expect(screen.getByText("2 of 3")).toBeTruthy();
    const title = screen.getByRole("heading", { name: "Order details" });
    const column = title.closest(".flex-col");
    expect(column).not.toBeNull();
    expect(column?.contains(pager)).toBe(false);
    expect(pager.parentElement?.contains(title)).toBe(true);
    expect(follows(title, pager)).toBe(true);
    expect(follows(pager, screen.getByRole("button", { name: /Close/ }))).toBe(true);
  });
});
