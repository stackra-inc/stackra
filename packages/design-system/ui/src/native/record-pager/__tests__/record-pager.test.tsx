/**
 * Stackra file contract:
 * Purpose: proves the native RecordPager is a named toolbar showing "5 of 7", moves with its two buttons, announces
 *          the new place after a move but not when it first shows, hides for a record outside the view, and keeps a
 *          dirty record when the caller's question answers no.
 * Boundary: react-native is the DOM stand-in of `#testing/fakes/native-dom` with a spied announcer; the native Text
 *           and IconButton are plain DOM stand-ins; the page's list order store is real.
 * Runtime: node
 * Governing contract: ADR 0302 (decision 3); ADR 0022 (test placement); STA-3747.
 */
// @vitest-environment jsdom
import { act, render, screen } from "@testing-library/react";
import { useState } from "react";

import { usePublishListOrder } from "#react/hooks/use-publish-list-order";
import { RecordPager } from "#native/record-pager/record-pager";

const said = vi.hoisted(() => [] as string[]);

vi.mock("react-native", async () => ({
  ...(await import("#testing/fakes/native-dom")).nativeDom,
  AccessibilityInfo: { announceForAccessibility: (text: string) => said.push(text) },
}));
vi.mock("#native/text/text", async () => (await import("#testing/fakes/text-dom")).textDom);
vi.mock("#native/icon-button/icon-button", async () => {
  const { createElement } = await import("react");
  return {
    IconButton: (props: { label: string; isDisabled?: boolean; onPress?: () => void }) =>
      createElement("button", {
        type: "button",
        "aria-label": props.label,
        disabled: props.isDisabled,
        onClick: props.onPress,
      }),
  };
});

const IDS = ["a", "b", "c", "d", "e", "f", "g"];

/** A list that publishes `ids` and a drawer header that opens `start`. */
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
  readonly confirmLeave?: () => boolean;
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

const press = async (name: string) => {
  await act(async () => screen.getByRole("button", { name }).click());
};

describe("RecordPager (native)", () => {
  beforeEach(() => {
    said.length = 0;
  });

  it("shows the place, moves with its buttons and announces the new place", async () => {
    render(<Harness list="native-pager" ids={IDS} start="e" />);
    expect(screen.getByRole("toolbar", { name: "Records in this list" })).toBeTruthy();
    expect(screen.getByText("5 of 7")).toBeTruthy();
    expect(said).toEqual([]);
    await press("Next record");
    expect(screen.getByTestId("open").textContent).toBe("f");
    expect(screen.getByText("6 of 7")).toBeTruthy();
    expect(said.at(-1)).toBe("6 of 7");
    await press("Previous record");
    expect(screen.getByText("5 of 7")).toBeTruthy();
  });

  it("hides for a record outside the view", () => {
    const { rerender } = render(<Harness list="native-hide" ids={IDS} start="e" />);
    rerender(<Harness list="native-hide" ids={["a", "b"]} start="e" />);
    expect(screen.queryByRole("toolbar", { name: "Records in this list" })).toBeNull();
  });

  it("keeps a dirty record when the question answers no", async () => {
    const stay = vi.fn(() => false);
    render(<Harness list="native-dirty" ids={IDS} start="e" isDirty confirmLeave={stay} />);
    await press("Next record");
    expect(stay).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("open").textContent).toBe("e");
  });
});
