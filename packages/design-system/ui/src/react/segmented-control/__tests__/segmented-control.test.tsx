/**
 * Stackra file contract:
 * Purpose: proves the web SegmentedControl's thumb sits under the chosen option at every index in LTR and in RTL
 *          (STA-3708): it is placed with `inset-inline-start` from the option's logical start, so a measurement taken
 *          before the page's direction flipped is still right, and it follows a new choice.
 * Boundary: jsdom with the real React Aria RadioGroup. jsdom does no layout, so the boxes (`offsetLeft`,
 *           `offsetWidth`, the track's `clientWidth`) and the computed direction are stubbed per test; the geometry is
 *           a 208-wide track with 4 of padding and options 60, 70 and 70 wide.
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); ADR 0060 (RTL); ADR 0022 (test placement); STA-3708.
 */
// @vitest-environment jsdom
import { act, fireEvent, render, screen } from "@testing-library/react";

import { logicalStartOf } from "#react/segmented-control/logical-start-of.function";
import { SegmentedControl } from "#react/segmented-control/segmented-control";

const ITEMS = [
  { id: "day", label: "Day" },
  { id: "week", label: "Week" },
  { id: "month", label: "Month" },
];

/** Physical boxes of each option in each direction: the RTL row is the LTR row mirrored in the 208-wide track. */
const BOXES: Record<"ltr" | "rtl", Record<string, { left: number; width: number }>> = {
  ltr: {
    day: { left: 4, width: 60 },
    week: { left: 64, width: 70 },
    month: { left: 134, width: 70 },
  },
  rtl: {
    day: { left: 144, width: 60 },
    week: { left: 74, width: 70 },
    month: { left: 4, width: 70 },
  },
};

/** The direction jsdom reports for every element (it does not compute `dir` into `direction`). */
let direction: "ltr" | "rtl" = "ltr";

/** The stubbed box of an option in the current direction (none for any other element). */
const box = (element: HTMLElement) => BOXES[direction][element.dataset["key"] ?? ""];

beforeAll(() => {
  // jsdom ships no `CSS.escape`; the component only escapes plain ids here.
  if (typeof globalThis.CSS === "undefined") {
    Object.defineProperty(globalThis, "CSS", { value: { escape: (text: string) => text } });
  }
  Object.defineProperty(HTMLElement.prototype, "offsetLeft", {
    configurable: true,
    get(this: HTMLElement) {
      return box(this)?.left ?? 0;
    },
  });
  Object.defineProperty(HTMLElement.prototype, "offsetWidth", {
    configurable: true,
    get(this: HTMLElement) {
      return box(this)?.width ?? 0;
    },
  });
  Object.defineProperty(HTMLElement.prototype, "clientWidth", {
    configurable: true,
    get(this: HTMLElement) {
      return this.dataset["slot"] === "segmented-control" ? 208 : 0;
    },
  });
  const real = window.getComputedStyle.bind(window);
  vi.spyOn(window, "getComputedStyle").mockImplementation((element) => {
    const style = real(element);
    return new Proxy(style, {
      get: (target, key) => {
        if (key === "direction") return direction;
        const value: unknown = Reflect.get(target, key, target);
        // The declaration's methods check their receiver, so they are called on the real object.
        return typeof value === "function"
          ? (value as (...args: unknown[]) => unknown).bind(target)
          : value;
      },
    });
  });
});

beforeEach(() => {
  direction = "ltr";
});

const thumbOf = (container: HTMLElement) =>
  container.querySelector<HTMLElement>("[data-slot=segmented-control-thumb]");

describe("SegmentedControl (web)", () => {
  it.each(["ltr", "rtl"] as const)(
    "places the thumb at each option's logical start in %s (STA-3708)",
    (dir) => {
      direction = dir;
      for (const [index, item] of ITEMS.entries()) {
        const { container, unmount } = render(
          <SegmentedControl label="Range" items={ITEMS} selectedKey={item.id} />,
        );
        const thumb = thumbOf(container);
        // The logical starts are the same in both directions: 4, 64 and 134 from the start edge.
        expect(thumb?.style.insetInlineStart).toBe(`${[4, 64, 134][index]}px`);
        expect(thumb?.style.width).toBe(`${[60, 70, 70][index]}px`);
        // Never a physical placement that a direction flip would leave under the mirror option.
        expect(thumb?.style.left).toBe("");
        expect(thumb?.style.transform).toBe("");
        unmount();
      }
    },
  );

  it("keeps a measurement taken before the direction flipped right (the locale-switch race)", () => {
    // Measured while the page is still LTR, then the page turns Arabic without the component re-measuring.
    const { container } = render(
      <SegmentedControl label="Range" items={ITEMS} defaultSelectedKey="week" />,
    );
    expect(thumbOf(container)?.style.insetInlineStart).toBe("64px");
    direction = "rtl";
    // The inset is logical, so the browser puts it 64 from the RIGHT edge now: under Week, its logical place.
    expect(thumbOf(container)?.style.insetInlineStart).toBe("64px");
  });

  it("follows a new choice in RTL and reports it", () => {
    direction = "rtl";
    const onSelectionChange = vi.fn();
    const { container } = render(
      <SegmentedControl label="Range" items={ITEMS} onSelectionChange={onSelectionChange} />,
    );
    expect(thumbOf(container)?.style.insetInlineStart).toBe("4px");
    act(() => {
      fireEvent.click(screen.getByText("Month"));
    });
    expect(onSelectionChange).toHaveBeenCalledWith("month");
    expect(thumbOf(container)?.style.insetInlineStart).toBe("134px");
    expect(screen.getByRole("radiogroup", { name: "Range" })).toBeTruthy();
  });

  it("mirrors a physical offset into a logical start only in RTL", () => {
    const track = document.createElement("div");
    track.dataset["slot"] = "segmented-control";
    const segment = document.createElement("label");
    segment.dataset["key"] = "week";
    expect(logicalStartOf(track, segment)).toEqual({ start: 64, width: 70 });
    direction = "rtl";
    expect(logicalStartOf(track, segment)).toEqual({ start: 64, width: 70 });
  });
});
