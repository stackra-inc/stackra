/**
 * Stackra file contract:
 * Purpose: proves the web LiveCursor is hidden from assistive technology, places itself with a transform at (x, y),
 *          colours itself from its slot (or a slot hashed from the name), shows the name, the optional image and
 *          activity line, fades its arrow (not its words) while idle, and passes root props through.
 * Boundary: jsdom with real HeroUI helpers; the theme CSS is not loaded, so colour and fade are checked by variable
 *           and class only.
 * Runtime: browser
 * Governing contract: ADR 0022 (test placement); ADR 0302 (decision 3); ADR 0346 (decision 4); STA-3422.
 */
// @vitest-environment jsdom
import { render } from "@testing-library/react";

import { presenceSlotOf } from "#core/functions/presence-slot-of.function";
import { LiveCursor } from "#react/live-cursor/live-cursor";

const rootOf = (container: HTMLElement) =>
  container.querySelector<HTMLElement>('[data-slot="live-cursor"]');

describe("LiveCursor (web)", () => {
  it("is decorative, placed by a transform and coloured from its slot", () => {
    const { container } = render(<LiveCursor name="Ada Lovelace" x={120} y={48} colorSlot={3} />);
    const root = rootOf(container);
    expect(root?.getAttribute("aria-hidden")).toBe("true");
    expect(root?.style.transform).toBe("translate3d(120px, 48px, 0)");
    expect(root?.style.getPropertyValue("--live-cursor-color")).toBe("var(--chart-3)");
    expect(root?.dataset["color"]).toBe("chart-3");
    expect(root?.className).toContain("motion-reduce:transition-none");
    expect(container.textContent).toContain("Ada Lovelace");
  });

  it("hashes the name into a slot when none is given", () => {
    const { container } = render(<LiveCursor name="ليلى أحمد" x={0} y={0} />);
    expect(rootOf(container)?.dataset["color"]).toBe(`chart-${presenceSlotOf("ليلى أحمد")}`);
  });

  it("shows the image and the activity line, each in its own direction", () => {
    const { container } = render(
      <LiveCursor name="Omar" x={1} y={2} src="/omar.png" message="Adding a table" />,
    );
    const image = container.querySelector('[data-slot="live-cursor-image"]');
    expect(image?.getAttribute("src")).toBe("/omar.png");
    expect(image?.getAttribute("alt")).toBe("");
    const message = container.querySelector('[data-slot="live-cursor-message"]');
    expect(message?.textContent).toBe("Adding a table");
    expect(message?.getAttribute("dir")).toBe("auto");
  });

  it("leaves out the image and activity line when they are missing", () => {
    const { container } = render(<LiveCursor name="Omar" x={1} y={2} message="" />);
    expect(container.querySelector('[data-slot="live-cursor-image"]')).toBeNull();
    expect(container.querySelector('[data-slot="live-cursor-message"]')).toBeNull();
  });

  it("fades its arrow while idle, never the name, and passes root props through", () => {
    const { container } = render(
      <LiveCursor name="Grace" x={0} y={0} isIdle className="mine" data-testid="c" />,
    );
    const root = rootOf(container);
    expect(root?.dataset["idle"]).toBe("");
    // The words keep their contrast (WCAG 1.4.3): only the arrow fades, and the tag's border pales.
    expect(root?.className).not.toContain("opacity-40");
    expect(
      container.querySelector('[data-slot="live-cursor-pointer"]')?.getAttribute("class"),
    ).toContain("opacity-40");
    expect(container.querySelector('[data-slot="live-cursor-tag"]')?.className).toContain("40%");
    expect(root?.className).toContain("mine");
    expect(root?.dataset["testid"]).toBe("c");
  });
});
