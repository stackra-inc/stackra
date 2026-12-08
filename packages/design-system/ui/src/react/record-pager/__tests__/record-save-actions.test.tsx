/**
 * Stackra file contract:
 * Purpose: proves the web RecordSaveActions makes "Save and next" the primary action beside Save while the list has a
 *          next record, saves first and moves only once the save has finished, stays when the save answers false,
 *          saves without moving from Save, and offers Save alone on the last record.
 * Boundary: jsdom with real HeroUI and React Aria and the page's list order store; each test publishes under its own
 *           list key.
 * Runtime: browser
 * Governing contract: ADR 0022 (test placement); STA-3747 (RecordPager tests in Done when: "Save and next" saves and
 *          then moves).
 */
// @vitest-environment jsdom
import { act, render, screen } from "@testing-library/react";
import { useState } from "react";

import { usePublishListOrder } from "#react/hooks/use-publish-list-order";
import { RecordSaveActions } from "#react/record-pager/record-save-actions";

const IDS = ["a", "b", "c"];

/** A list that publishes `IDS` and an edit drawer's footer for `start`. */
function Harness({
  list,
  start,
  onSave,
}: {
  readonly list: string;
  readonly start: string;
  readonly onSave: () => unknown;
}) {
  usePublishListOrder(list, IDS);
  const [id, setId] = useState(start);
  return (
    <>
      <p data-testid="open">{id}</p>
      <RecordSaveActions list={list} recordId={id} onMove={setId} onSave={onSave} />
    </>
  );
}

const open = () => screen.getByTestId("open").textContent;

describe("RecordSaveActions (web)", () => {
  it("saves first, then moves to the record that was next", async () => {
    // The save stays pending until the test resolves it.
    const pending: { resolve?: (value?: unknown) => void } = {};
    const onSave = vi.fn(
      () =>
        new Promise((resolve) => {
          pending.resolve = resolve;
        }),
    );
    render(<Harness list="save-next" start="a" onSave={onSave} />);
    expect(screen.getByRole("button", { name: "Save" })).toBeTruthy();
    await act(async () => screen.getByRole("button", { name: "Save and next" }).click());
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(open()).toBe("a");
    await act(async () => pending.resolve?.());
    expect(open()).toBe("b");
  });

  it("stays on the record when the save answers false", async () => {
    const onSave = vi.fn(async () => false);
    render(<Harness list="save-fails" start="a" onSave={onSave} />);
    await act(async () => screen.getByRole("button", { name: "Save and next" }).click());
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(open()).toBe("a");
  });

  it("saves without moving from Save", async () => {
    const onSave = vi.fn();
    render(<Harness list="save-only" start="a" onSave={onSave} />);
    await act(async () => screen.getByRole("button", { name: "Save" }).click());
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(open()).toBe("a");
  });

  it("offers Save alone on the last record", () => {
    render(<Harness list="save-last" start="c" onSave={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Save" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Save and next" })).toBeNull();
  });
});
