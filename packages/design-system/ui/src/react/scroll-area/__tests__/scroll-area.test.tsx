/**
 * Stackra file contract:
 * Purpose: proves the web ScrollArea is a named, focusable region bounded by `maxSize`, whose `ref` is the scrolling
 *          element and whose `onScroll` hears its scrolls, so a live log can follow its newest line (STA-3434).
 * Boundary: jsdom with the real HeroUI ScrollShadow.
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); ADR 0022 (test placement); STA-1371.
 */
// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { createRef } from "react";

import { ScrollArea } from "#react/scroll-area/scroll-area";

// jsdom has no ResizeObserver; ScrollShadow watches its size with one.
globalThis.ResizeObserver ??= class {
  observe() {}

  unobserve() {}

  disconnect() {}
} as unknown as typeof ResizeObserver;

describe("ScrollArea (web)", () => {
  it("is a named, focusable region bounded by maxSize", () => {
    render(
      <ScrollArea label="Terms" maxSize={240}>
        <p>Long terms</p>
      </ScrollArea>,
    );
    const region = screen.getByRole("region", { name: "Terms" });
    expect(region.tabIndex).toBe(0);
    expect(region.style.maxHeight).toBe("240px");
  });

  it("hands its scrolling element to the ref and its scrolls to onScroll (STA-3434)", () => {
    const ref = createRef<HTMLDivElement>();
    const onScroll = vi.fn();
    render(
      <ScrollArea label="Live log" maxSize={120} ref={ref} onScroll={onScroll}>
        <p>line 1</p>
      </ScrollArea>,
    );
    const region = screen.getByRole("region", { name: "Live log" });
    expect(ref.current).toBe(region);
    // A live log follows its newest line by setting the element's scroll position.
    ref.current?.scrollTo({ top: 500 });
    fireEvent.scroll(region);
    expect(onScroll).toHaveBeenCalledTimes(1);
  });
});
