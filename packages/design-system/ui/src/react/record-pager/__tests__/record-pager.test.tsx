/**
 * Stackra file contract:
 * Purpose: proves the web RecordPager shows "5 of 7" in a named group, moves with J and K and with its two buttons
 *          (whose `aria-keyshortcuts` name the keys), keeps the count current, follows the list as it is filtered and
 *          sorted now, hides for a record outside the view (and for a list of one), asks before dropping unsaved
 *          edits (the caller's question, the ConfirmationProvider's, and no move when nothing can ask), and puts focus
 *          on the button pressed, or on the other one at the end of the list.
 * Boundary: jsdom with real HeroUI, React Aria, the ShortcutProvider and the page's list order store; each test
 *           publishes under its own list key, and the list leaves (withdrawing its order) when the test unmounts.
 * Runtime: browser
 * Governing contract: ADR 0022 (test placement); ADR 0508; STA-3747 (RecordPager tests in Done when).
 */
// @vitest-environment jsdom
import { ShortcutProvider } from "@stackra/shortcuts/react";
import { act, render, screen } from "@testing-library/react";
import { useState } from "react";

import { ConfirmationProvider } from "#react/confirmation/confirmation-provider";
import { usePublishListOrder } from "#react/hooks/use-publish-list-order";
import { RecordPager } from "#react/record-pager/record-pager";

const IDS = ["a", "b", "c", "d", "e", "f", "g"];

/** A list that publishes `ids` and a drawer header that opens `start` and moves with the pager. */
function Harness({
  list,
  ids,
  start,
  isDirty,
  confirmLeave,
}: {
  readonly list: string;
  readonly ids: readonly string[];
  readonly start: string;
  readonly isDirty?: boolean;
  readonly confirmLeave?: () => boolean | Promise<boolean>;
}) {
  usePublishListOrder(list, ids);
  const [id, setId] = useState(start);
  return (
    <>
      <p data-testid="open">{id}</p>
      <RecordPager
        list={list}
        recordId={id}
        onMove={setId}
        isDirty={isDirty}
        confirmLeave={confirmLeave}
      />
    </>
  );
}

/** A plain key press on the page, as the ShortcutProvider hears it. */
const key = (letter: "j" | "k") =>
  act(() => {
    window.dispatchEvent(
      new KeyboardEvent("keydown", {
        code: `Key${letter.toUpperCase()}`,
        key: letter,
        bubbles: true,
      }),
    );
  });

/** Presses a button by its name and lets the move settle. */
const press = async (name: string) => {
  await act(async () => screen.getByRole("button", { name }).click());
};

const open = () => screen.getByTestId("open").textContent;

describe("RecordPager (web)", () => {
  it("shows the place, moves with J and K and the buttons, and names the keys", async () => {
    render(
      <ShortcutProvider>
        <Harness list="pager-keys" ids={IDS} start="e" />
      </ShortcutProvider>,
    );
    expect(screen.getByRole("group", { name: "Records in this list" })).toBeTruthy();
    expect(screen.getByText("5 of 7")).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Next record" }).getAttribute("aria-keyshortcuts"),
    ).toBe("J");
    expect(
      screen.getByRole("button", { name: "Previous record" }).getAttribute("aria-keyshortcuts"),
    ).toBe("K");
    key("j");
    expect(open()).toBe("f");
    expect(screen.getByText("6 of 7")).toBeTruthy();
    key("k");
    key("k");
    expect(open()).toBe("d");
    expect(screen.getByText("4 of 7")).toBeTruthy();
    await press("Next record");
    expect(open()).toBe("e");
    expect(screen.getByText("5 of 7")).toBeTruthy();
    await press("Previous record");
    expect(open()).toBe("d");
  });

  it("follows the list as it is sorted and filtered now", () => {
    const { rerender } = render(<Harness list="pager-view" ids={IDS} start="e" />);
    expect(screen.getByText("5 of 7")).toBeTruthy();
    rerender(<Harness list="pager-view" ids={[...IDS].reverse()} start="e" />);
    expect(screen.getByText("3 of 7")).toBeTruthy();
    rerender(<Harness list="pager-view" ids={["b", "e", "g"]} start="e" />);
    expect(screen.getByText("2 of 3")).toBeTruthy();
  });

  it("hides for a record outside the view, and for a list of one", () => {
    const { rerender } = render(<Harness list="pager-hide" ids={IDS} start="e" />);
    expect(screen.queryByRole("group", { name: "Records in this list" })).not.toBeNull();
    rerender(<Harness list="pager-hide" ids={["a", "b"]} start="e" />);
    expect(screen.queryByRole("group", { name: "Records in this list" })).toBeNull();
    rerender(<Harness list="pager-hide" ids={["e"]} start="e" />);
    expect(screen.queryByRole("group", { name: "Records in this list" })).toBeNull();
  });

  it("asks the caller's question before dropping unsaved edits", async () => {
    const stay = vi.fn(() => false);
    const { rerender } = render(
      <Harness list="pager-ask" ids={IDS} start="e" isDirty confirmLeave={stay} />,
    );
    await press("Next record");
    expect(stay).toHaveBeenCalledTimes(1);
    expect(open()).toBe("e");
    const leave = vi.fn(async () => true);
    rerender(<Harness list="pager-ask" ids={IDS} start="e" isDirty confirmLeave={leave} />);
    await press("Next record");
    expect(leave).toHaveBeenCalledTimes(1);
    expect(open()).toBe("f");
  });

  it("asks through the ConfirmationProvider when the caller gives no question", async () => {
    render(
      <ConfirmationProvider>
        <Harness list="pager-provider" ids={IDS} start="e" isDirty />
      </ConfirmationProvider>,
    );
    await press("Next record");
    expect(screen.getByText("Discard unsaved changes?")).toBeTruthy();
    expect(open()).toBe("e");
    await press("Discard changes");
    expect(open()).toBe("f");
  });

  it("never drops unsaved edits when nothing can ask", async () => {
    render(<Harness list="pager-no-ask" ids={IDS} start="e" isDirty />);
    await press("Next record");
    expect(open()).toBe("e");
  });

  it("puts focus on the button pressed, or on the other one at the end of the list", async () => {
    render(<Harness list="pager-focus" ids={IDS} start="e" />);
    await press("Next record");
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Next record" }));
    await press("Next record");
    expect(open()).toBe("g");
    expect(screen.getByText("7 of 7")).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Previous record" }));
  });
});
