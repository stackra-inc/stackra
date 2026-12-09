/**
 * Stackra file contract:
 * Purpose: proves the web Splitter: a focusable window splitter (`role="separator"`) with its orientation, value,
 *          bounds and name (its own word, or the caller's); the arrow keys move the edge 8 px inside the range, Shift
 *          with them goes to the next snap step and stays at the ends, Home and End go to the ends; a double-click goes
 *          back to the default or calls `onResetSize`; a drag follows the pointer past a small slop, lands on a step
 *          within 8 px and turns the box's easing off while it runs; right-to-left mirrors a vertical splitter and
 *          never a horizontal one; with `onCollapse`, Enter or a drag past half the smallest size collapses; a key it
 *          acts on stays away from the page; a disabled splitter is out of the tab order and the accessibility tree,
 *          and only a press and its own drag reach it.
 * Boundary: jsdom; the theme CSS is not loaded, so attributes and classes are checked, not looks. Right-to-left is the
 *           strip's own `direction` style, which the splitter reads as computed, as it reads the page's in an app.
 * Runtime: browser
 * Governing contract: ADR 0022 (test placement); WAI-ARIA window splitter pattern; STA-3811 (every edge between zones
 *          has a handle: snap steps, a double-click reset, arrow keys by 8, Shift by the next step).
 */
// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";

import { Splitter } from "#react/splitter/splitter";
import type { SplitterProps } from "#react/splitter/splitter.props";

/** Example snap steps. */
const STEPS: readonly number[] = Object.freeze([200, 280, 360, 480]);

/** The splitter's props, but the box owns the size and its range. */
type BoxProps = Omit<SplitterProps, "value" | "minValue" | "maxValue" | "onChange"> & {
  readonly onChange?: ((value: number) => void) | undefined;
};

/** A box that owns its size, from 200 to 480 and 280 to start, resized by a splitter on its edge. */
function Box({ onChange, ...props }: BoxProps) {
  const [size, setSize] = useState(280);
  return (
    <div data-testid="box" data-slot="box">
      <Splitter
        defaultValue={280}
        steps={STEPS}
        resizing="[data-slot=box]"
        {...props}
        value={size}
        minValue={200}
        maxValue={480}
        onChange={(next) => {
          setSize(next);
          onChange?.(next);
        }}
      />
    </div>
  );
}

const strip = () => screen.getByRole("separator");
const sizeNow = () => strip().getAttribute("aria-valuenow");
const press = (key: string, shiftKey = false) => fireEvent.keyDown(strip(), { key, shiftKey });

/** A drag of the primary button along x (or y) from `from` to `to`. */
const drag = (element: HTMLElement, from: number, to: number, axis: "clientX" | "clientY") => {
  fireEvent.pointerDown(element, { button: 0, pointerId: 1, [axis]: from });
  fireEvent.pointerMove(element, { pointerId: 1, [axis]: to });
  fireEvent.pointerUp(element, { pointerId: 1, [axis]: to });
};

beforeEach(() => {
  Element.prototype.setPointerCapture = vi.fn();
});

describe("Splitter (web)", () => {
  it("is a focusable window splitter with its orientation, value, bounds and name", () => {
    render(<Box aria-controls="pane" />);
    const handle = screen.getByRole("separator", { name: "Resize" });
    expect(handle.getAttribute("aria-orientation")).toBe("vertical");
    expect(handle.getAttribute("aria-valuenow")).toBe("280");
    expect(handle.getAttribute("aria-valuemin")).toBe("200");
    expect(handle.getAttribute("aria-valuemax")).toBe("480");
    expect(handle.getAttribute("aria-controls")).toBe("pane");
    expect(handle.tabIndex).toBe(0);
    expect(handle.getAttribute("data-slot")).toBe("splitter");
    expect(handle.className).toContain("cursor-col-resize");
  });

  it("takes the caller's name and slot, and lies across with `horizontal`", () => {
    render(<Box label="Resize the list" orientation="horizontal" data-slot="list-handle" />);
    const handle = screen.getByRole("separator", { name: "Resize the list" });
    expect(handle.getAttribute("aria-orientation")).toBe("horizontal");
    expect(handle.getAttribute("data-slot")).toBe("list-handle");
    expect(handle.className).toContain("cursor-row-resize");
  });

  it("moves the edge 8 px with the arrow keys, held inside the range", () => {
    const onChange = vi.fn();
    render(<Box onChange={onChange} />);
    // The box comes first, so the splitter is on its end edge: Right grows it and Left shrinks it.
    press("ArrowRight");
    expect(sizeNow()).toBe("288");
    expect(onChange).toHaveBeenLastCalledWith(288);
    press("ArrowLeft");
    press("ArrowLeft");
    expect(sizeNow()).toBe("272");
    // Up and Down move a horizontal splitter only.
    press("ArrowUp");
    expect(sizeNow()).toBe("272");
    press("End");
    press("ArrowRight");
    expect(sizeNow()).toBe("480");
  });

  it("goes to the next snap step with Shift and an arrow, and stays at either end", () => {
    render(<Box />);
    press("ArrowRight", true);
    expect(sizeNow()).toBe("360");
    press("ArrowRight", true);
    expect(sizeNow()).toBe("480");
    press("ArrowRight", true);
    expect(sizeNow()).toBe("480");
    press("ArrowLeft");
    expect(sizeNow()).toBe("472");
    press("ArrowLeft", true);
    expect(sizeNow()).toBe("360");
    press("ArrowLeft", true);
    press("ArrowLeft", true);
    expect(sizeNow()).toBe("200");
    press("ArrowLeft", true);
    expect(sizeNow()).toBe("200");
  });

  it("goes to the smallest size on Home and the largest on End", () => {
    const onChange = vi.fn();
    render(<Box onChange={onChange} />);
    press("Home");
    expect(sizeNow()).toBe("200");
    expect(onChange).toHaveBeenLastCalledWith(200);
    press("End");
    expect(sizeNow()).toBe("480");
    expect(onChange).toHaveBeenLastCalledWith(480);
  });

  it("goes back to the default on a double-click, or calls onResetSize, and does nothing without either", () => {
    const first = render(<Box />);
    press("End");
    fireEvent.doubleClick(strip());
    expect(sizeNow()).toBe("280");
    first.unmount();

    const onResetSize = vi.fn();
    const second = render(<Box onResetSize={onResetSize} />);
    press("End");
    fireEvent.doubleClick(strip());
    expect(onResetSize).toHaveBeenCalledTimes(1);
    expect(sizeNow()).toBe("480");
    second.unmount();

    render(<Box defaultValue={undefined} />);
    press("End");
    fireEvent.doubleClick(strip());
    expect(sizeNow()).toBe("480");
  });

  it("follows a drag, lands on a step within 8 px and turns the box's easing off while it runs", () => {
    render(<Box />);
    const handle = strip();
    const box = screen.getByTestId("box");
    fireEvent.pointerDown(handle, { button: 0, pointerId: 1, clientX: 500 });
    // A move inside the slop is still a press.
    fireEvent.pointerMove(handle, { pointerId: 1, clientX: 502 });
    expect(sizeNow()).toBe("280");
    expect(box.hasAttribute("data-resizing")).toBe(false);
    fireEvent.pointerMove(handle, { pointerId: 1, clientX: 550 });
    expect(sizeNow()).toBe("330");
    expect(box.hasAttribute("data-resizing")).toBe(true);
    // 355 is within 8 px of 360.
    fireEvent.pointerMove(handle, { pointerId: 1, clientX: 575 });
    expect(sizeNow()).toBe("360");
    // Far out: held at the largest size.
    fireEvent.pointerMove(handle, { pointerId: 1, clientX: 900 });
    expect(sizeNow()).toBe("480");
    fireEvent.pointerUp(handle, { pointerId: 1, clientX: 900 });
    expect(box.hasAttribute("data-resizing")).toBe(false);
    // A secondary button starts nothing.
    fireEvent.pointerDown(handle, { button: 2, pointerId: 1, clientX: 900 });
    fireEvent.pointerMove(handle, { pointerId: 1, clientX: 100 });
    expect(sizeNow()).toBe("480");
  });

  it("mirrors a vertical splitter in right-to-left, and never a horizontal one", () => {
    const first = render(<Box />);
    // In right-to-left the box's end edge is on the left: Left grows it, and so does a drag to the left.
    strip().style.direction = "rtl";
    press("ArrowLeft");
    expect(sizeNow()).toBe("288");
    press("ArrowRight", true);
    expect(sizeNow()).toBe("280");
    drag(strip(), 500, 450, "clientX");
    expect(sizeNow()).toBe("330");
    first.unmount();

    // A box below the splitter, as a dock: Up grows it in either direction, and Left and Right do nothing.
    render(<Box orientation="horizontal" edge="start" />);
    strip().style.direction = "rtl";
    press("ArrowUp");
    expect(sizeNow()).toBe("288");
    press("ArrowLeft");
    expect(sizeNow()).toBe("288");
    drag(strip(), 600, 550, "clientY");
    expect(sizeNow()).toBe("338");
  });

  it("collapses on Enter or a drag past half the smallest size with onCollapse, and otherwise holds the size", () => {
    const onCollapse = vi.fn();
    const first = render(<Box onCollapse={onCollapse} />);
    press("Enter");
    expect(onCollapse).toHaveBeenCalledTimes(1);
    // 280 less 190 is 90, under half the smallest size (100).
    drag(strip(), 500, 310, "clientX");
    expect(onCollapse).toHaveBeenCalledTimes(2);
    expect(sizeNow()).toBe("280");
    first.unmount();

    render(<Box />);
    press("Enter");
    drag(strip(), 500, 310, "clientX");
    expect(sizeNow()).toBe("200");
  });

  it("keeps the keys it acts on away from the page around it", () => {
    render(<Box />);
    const heard: string[] = [];
    const listen = (event: KeyboardEvent) => heard.push(event.key);
    document.addEventListener("keydown", listen);
    press("ArrowRight");
    press("Home");
    press("Escape");
    document.removeEventListener("keydown", listen);
    expect(heard).toEqual(["Escape"]);
  });

  it("leaves the tab order and the accessibility tree when disabled, where only a press and its drag act", () => {
    const onChange = vi.fn();
    const onPress = vi.fn();
    const first = render(<Box isDisabled onChange={onChange} onPress={onPress} />);
    expect(screen.queryByRole("separator")).toBeNull();
    const handle = first.container.querySelector<HTMLElement>(
      "[data-slot=splitter]",
    ) as HTMLElement;
    expect(handle.getAttribute("aria-hidden")).toBe("true");
    expect(handle.hasAttribute("tabindex")).toBe(false);
    fireEvent.keyDown(handle, { key: "End" });
    fireEvent.doubleClick(handle);
    drag(handle, 500, 560, "clientX");
    expect(onChange).not.toHaveBeenCalled();
    expect(onPress).not.toHaveBeenCalled();
    drag(handle, 500, 500, "clientX");
    expect(onPress).toHaveBeenCalledTimes(1);
    first.unmount();

    const onDragMove = vi.fn();
    const second = render(<Box isDisabled onDragMove={onDragMove} />);
    drag(
      second.container.querySelector<HTMLElement>("[data-slot=splitter]") as HTMLElement,
      500,
      560,
      "clientX",
    );
    expect(onDragMove).toHaveBeenLastCalledWith(340, 60);
  });
});
