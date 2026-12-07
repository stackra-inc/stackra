/**
 * Stackra file contract:
 * Purpose: proves the web CursorLayer keeps its surface interactive under a hidden, click-through overlay, draws one
 *          LiveCursor per collaborator at the viewport's screen position in the person's slot colour, hides every
 *          cursor while `isVisible` is false, and passes root props through.
 * Boundary: jsdom with real HeroUI helpers; positions are read from each cursor's transform.
 * Runtime: browser
 * Governing contract: ADR 0022 (test placement); ADR 0302 (decision 3); ADR 0270 (decision 6); STA-3422.
 */
// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";

import { presenceSlotOf } from "#core/functions/presence-slot-of.function";
import { CursorLayer } from "#react/cursor-layer/cursor-layer";

const CURSORS = [
  { id: "p1", name: "Ada Lovelace", x: 10, y: 20, colorSlot: 2 },
  { id: "p2", name: "ليلى أحمد", x: 100, y: 50, message: "Editing", isIdle: true },
];

const cursorsOf = (container: HTMLElement) => [
  ...container.querySelectorAll<HTMLElement>('[data-slot="live-cursor"]'),
];

describe("CursorLayer (web)", () => {
  it("draws the surface and a click-through, hidden overlay of cursors", () => {
    const { container } = render(
      <CursorLayer cursors={CURSORS}>
        <button type="button">Canvas</button>
      </CursorLayer>,
    );
    expect(screen.getByRole("button", { name: "Canvas" })).toBeTruthy();
    const overlay = container.querySelector<HTMLElement>('[data-slot="cursor-layer-overlay"]');
    expect(overlay?.getAttribute("aria-hidden")).toBe("true");
    expect(overlay?.className).toContain("pointer-events-none");
    const cursors = cursorsOf(container);
    expect(cursors).toHaveLength(2);
    expect(cursors[0]?.style.transform).toBe("translate3d(10px, 20px, 0)");
    expect(cursors[0]?.dataset["color"]).toBe("chart-2");
    expect(cursors[1]?.dataset["color"]).toBe(`chart-${presenceSlotOf("p2")}`);
    expect(cursors[1]?.dataset["idle"]).toBe("");
    expect(cursors[1]?.textContent).toContain("Editing");
  });

  it("applies the viewport's zoom and pan", () => {
    const { container } = render(
      <CursorLayer cursors={CURSORS} viewport={{ x: 5, y: -10, zoom: 2 }} />,
    );
    expect(cursorsOf(container)[0]?.style.transform).toBe("translate3d(25px, 30px, 0)");
  });

  it("hides every cursor but keeps the surface while not visible", () => {
    const { container } = render(
      <CursorLayer cursors={CURSORS} isVisible={false}>
        <p>Surface</p>
      </CursorLayer>,
    );
    expect(cursorsOf(container)).toHaveLength(0);
    expect(screen.getByText("Surface")).toBeTruthy();
  });

  it("is the positioned box and passes root props through", () => {
    render(<CursorLayer cursors={[]} className="h-96" data-testid="layer" id="l" />);
    const root = screen.getByTestId("layer");
    expect(root.className).toContain("relative");
    expect(root.className).toContain("h-96");
    expect(root.id).toBe("l");
  });
});
