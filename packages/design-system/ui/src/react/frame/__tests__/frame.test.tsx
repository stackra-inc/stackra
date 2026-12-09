/**
 * Stackra file contract:
 * Purpose: proves the web Frame draws a window (hidden neutral dots, an address pill that ends in an ellipsis instead
 *          of running into the dots, one edge and one soft shadow), a phone (true iPhone proportions in a graphite device
 *          with a graphite band, concentric radii, a status bar with 9:41 and the signal, wi-fi and battery icons, the
 *          Dynamic Island, the home indicator, the 59 and 34 point safe areas, whole items under a bottom fade, 288 px
 *          wide by default and mirrored in right-to-left), a plain and a schematic frame that lie flat (no grey band, no
 *          shadow), bleeds with logical margins, docks its tabs, colours everything from theme tokens (so dark mode
 *          swaps them and no brand tint reaches the device), and adds no focus stop or landmark of its own.
 * Boundary: jsdom with real HeroUI and the real icon registry; classes and attributes are checked, not computed
 *           styles (the light and dark renders are the visual check).
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); ADR 0022 (test placement); ADR 0060 (right-to-left); STA-2041.
 */
// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { I18nProvider } from "react-aria-components";

import { Frame } from "#react/frame/frame";

/** The element of one slot, or a failure naming it. */
function slot(container: HTMLElement, name: string): Element {
  const element = container.querySelector(`[data-slot="${name}"]`);
  if (element === null) throw new Error(`no ${name}`);
  return element;
}

/** Every class of a frame and its descendants, to prove no literal colour slipped in. */
function allClasses(container: HTMLElement): string {
  return [...container.querySelectorAll("[class]")]
    .map((element) => element.getAttribute("class") ?? "")
    .join(" ");
}

describe("Frame (web)", () => {
  it("draws a window with its title, hidden dots, one edge and one soft shadow on the frame radius", () => {
    const { container } = render(
      <Frame title="localhost:4000">
        <p>Body</p>
      </Frame>,
    );
    const frame = slot(container, "frame");
    expect(frame.className).toContain("rounded-[calc(var(--radius-lg)+var(--spacing))]");
    expect(frame.className).toContain("border-surface-edge");
    expect(frame.className).toContain("shadow-[var(--floating-shadow)]");
    expect(screen.getByText("localhost:4000")).toBeTruthy();
    expect(container.querySelector('[aria-hidden="true"]')?.children).toHaveLength(3);
    expect(screen.getByText("Body")).toBeTruthy();
    expect(container.querySelectorAll("[tabindex], [role]")).toHaveLength(0);
  });

  it("keeps the window bar on the surface with a hairline, never a grey or tinted band", () => {
    const { container } = render(
      <Frame title="console.example.com">
        <p>Body</p>
      </Frame>,
    );
    const bar = slot(container, "frame-bar");
    expect(bar.className).toContain("border-surface-hairline");
    expect(bar.className).not.toMatch(/\bbg-/);
    // The dots are the foreground at a low share: neutral in light and dark, whatever the brand.
    for (const dot of container.querySelector('[aria-hidden="true"]')?.children ?? [])
      expect(dot.className).toContain("var(--foreground)");
  });

  it("truncates a long address with an ellipsis before it reaches the dots", () => {
    const address =
      "console.example.com/billing/invoices/2026/december/overdue?customer=northwind&sort=due-date";
    const { container } = render(
      <Frame title={address}>
        <p>Body</p>
      </Frame>,
    );
    const bar = slot(container, "frame-bar");
    // The dots keep their own column; the address takes only what is left and can shrink to nothing.
    expect(bar.className).toContain("grid-cols-[3.25rem_minmax(0,1fr)_3.25rem]");
    const pill = slot(container, "frame-address");
    expect(pill.className).toContain("min-w-0");
    const text = screen.getByText(address);
    expect(text.className).toContain("truncate");
    expect(text.className).toContain("min-w-0");
    // Isolated, so an address keeps its punctuation in a right-to-left page.
    expect(text.getAttribute("dir")).toBe("auto");
  });

  it("draws a phone: a graphite device in true iPhone proportions with concentric radii, 288 px by default", () => {
    const { container } = render(
      <Frame variant="phone" title="ignored">
        <span>Phone</span>
      </Frame>,
    );
    const frame = slot(container, "frame");
    expect(frame.getAttribute("data-variant")).toBe("phone");
    expect(frame.className).toContain("w-72");
    expect(frame.className).toContain("max-w-full");
    expect(frame.className).toContain("@container");
    const device = slot(container, "frame-device");
    // The 390 by 844 screen plus an 8 point bezel each side, one point per 406th of the width given.
    expect(device.className).toContain("aspect-[406/860]");
    expect(device.className).toContain("[--frame-u:calc(100cqw/406)]");
    expect(device.className).toContain("p-[calc(8*var(--frame-u))]");
    // The outer radius is the screen's plus the bezel.
    expect(device.className).toContain("rounded-[calc(63*var(--frame-u))]");
    expect(slot(container, "frame-screen").className).toContain(
      "rounded-[calc(55*var(--frame-u))]",
    );
    // A neutral device colour from the theme, the same on a light or a dark page: never a brand tint.
    expect(device.className).toContain("bg-graphite-900");
    expect(device.className).toContain("ring-graphite-700");
    expect(device.className).not.toMatch(/accent|core|border-border|surface-secondary/);
    expect(container.querySelectorAll('[data-slot="frame-bar"]')).toHaveLength(0);
    expect(screen.queryByText("ignored")).toBeNull();
  });

  it("draws the phone's status bar, Dynamic Island and home indicator, hidden from assistive tech", () => {
    const { container } = render(
      <Frame variant="phone">
        <span>Phone</span>
      </Frame>,
    );
    const bar = slot(container, "frame-status-bar");
    expect(bar.getAttribute("aria-hidden")).toBe("true");
    expect(bar.textContent).toBe("9:41");
    // The time keeps its digits in order; the bar mirrors around it.
    expect(bar.querySelector('[dir="ltr"]')?.textContent).toBe("9:41");
    // Signal, wi-fi and battery, drawn from the icon set, not hand-made shapes.
    const icons = slot(container, "frame-status-icons").querySelectorAll("svg");
    expect(icons).toHaveLength(3);
    expect([...icons].map((icon) => icon.getAttribute("class"))).toEqual([
      expect.stringContaining("lucide-signal"),
      expect.stringContaining("lucide-wifi"),
      expect.stringContaining("lucide-battery-full"),
    ]);
    const island = slot(container, "frame-island");
    expect(island.parentElement).toBe(bar);
    expect(bar.className).toContain("grid-cols-[1fr_calc(126*var(--frame-u))_1fr]");
    expect(island.className).toContain("var(--ink)");
    const home = slot(container, "frame-home-indicator");
    expect(home.getAttribute("aria-hidden")).toBe("true");
    expect(home.className).toContain("w-[calc(134*var(--frame-u))]");
    expect(home.className).toContain("bg-foreground");
    expect(container.querySelectorAll("[tabindex], [role]")).toHaveLength(0);
  });

  it("keeps the phone's content inside the safe areas as whole items under a soft fade", () => {
    const { container } = render(
      <Frame variant="phone">
        <span>One</span>
        <span>Two</span>
      </Frame>,
    );
    const content = slot(container, "frame-content");
    expect(content.className).toContain("top-[calc(59*var(--frame-u))]");
    expect(content.className).toContain("pb-[calc(34*var(--frame-u))]");
    // A wrapping column hides an item that does not fit instead of cutting it in half.
    expect(content.className).toContain("flex-wrap");
    expect(content.className).toContain("*:shrink-0");
    expect(content.className).toContain("overflow-hidden");
    expect(content.className).toContain("[mask-image:linear-gradient(to_bottom");
    expect(content.children).toHaveLength(2);
  });

  it("mirrors the phone's status bar in right-to-left and never flips its icons", () => {
    const { container } = render(
      <I18nProvider locale="ar">
        <div dir="rtl">
          <Frame variant="phone">
            <span>هاتف</span>
          </Frame>
        </div>
      </I18nProvider>,
    );
    // A grid with no physical sides follows the page's direction: the time at the start, the icons at the end.
    expect(allClasses(container)).not.toMatch(/(^|\s)(ml|mr|pl|pr|left|right)-/);
    for (const icon of slot(container, "frame-status-icons").querySelectorAll("svg"))
      expect(icon.getAttribute("style") ?? "").not.toContain("scaleX(-1)");
  });

  it("colours every frame from theme tokens, so dark mode swaps them, with no literal colour", () => {
    const { container } = render(
      <>
        <Frame title="example.com">
          <span>Window</span>
        </Frame>
        <Frame variant="phone">
          <span>Phone</span>
        </Frame>
        <Frame variant="schematic" title="a.ts">
          <span>Schematic</span>
        </Frame>
        <Frame variant="plain">
          <span>Plain</span>
        </Frame>
      </>,
    );
    const classes = allClasses(container);
    expect(classes).not.toMatch(/#[0-9a-f]{3,8}\b|rgb\(|hsl\(|oklch\(\d/i);
    expect(classes).not.toMatch(
      /\b(bg|text|border|ring)-(black|white|gray|slate|zinc|neutral|stone)\b/,
    );
  });

  it("lays a plain frame flat: one edge, no shadow, no title bar", () => {
    const { container } = render(
      <Frame variant="plain" title="ignored">
        <span>Plain</span>
      </Frame>,
    );
    const frame = slot(container, "frame");
    expect(frame.className).toContain("border-surface-edge");
    expect(frame.className).toContain("rounded-[calc(var(--radius-lg)+var(--spacing))]");
    expect(frame.className).not.toContain("shadow");
    expect(container.querySelectorAll('[data-slot="frame-bar"]')).toHaveLength(0);
    expect(screen.queryByText("ignored")).toBeNull();
  });

  it("draws a schematic window: hidden stripes either side of its mono title, on the blueprint radius", () => {
    const { container } = render(
      <Frame variant="schematic" title="cancel-order.action.ts">
        <code>export class CancelOrderAction</code>
      </Frame>,
    );
    const frame = slot(container, "frame");
    expect(frame.getAttribute("data-variant")).toBe("schematic");
    expect(frame.className).toContain("rounded-[var(--blueprint-frame-radius)]");
    expect(frame.className).not.toContain("rounded-[calc(var(--radius-lg)+var(--spacing))]");
    expect(frame.className).not.toContain("shadow");
    const bar = slot(container, "frame-bar");
    expect(bar.className).toContain("h-7.5");
    expect(bar.className).not.toMatch(/\bbg-/);
    const stripes = bar.querySelectorAll('[aria-hidden="true"]');
    expect(stripes).toHaveLength(2);
    for (const stripe of stripes)
      expect(stripe.className).toContain("var(--blueprint-rule-width)_solid_var(--blueprint-rule)");
    expect(bar.children[1]?.textContent).toBe("cancel-order.action.ts");
    expect(bar.children[1]?.className).toContain("font-mono");
    // A file name is isolated, so a right-to-left page neither reorders nor clips it from the start.
    expect(bar.children[1]?.getAttribute("dir")).toBe("auto");
    expect(container.querySelectorAll("[tabindex], [role]")).toHaveLength(0);
  });

  it("draws one stripe across a schematic bar without a title, mirrored in right-to-left", () => {
    const { container } = render(
      <I18nProvider locale="ar">
        <Frame variant="schematic" bleed="end">
          <span>مخطط</span>
        </Frame>
      </I18nProvider>,
    );
    const bar = slot(container, "frame-bar");
    expect(bar.children).toHaveLength(1);
    expect(slot(container, "frame").className).toContain("-me-12");
  });

  it("bleeds with logical margins in right-to-left and docks its tabs", () => {
    const { container } = render(
      <I18nProvider locale="ar">
        <Frame bleed="bottom-end" tabs={<button type="button">الويب</button>}>
          <span>صورة</span>
        </Frame>
      </I18nProvider>,
    );
    const frame = slot(container, "frame");
    expect(frame.className).toContain("-me-12");
    expect(frame.className).toContain("-mb-12");
    expect(frame.className).toContain("border-e-0");
    expect(frame.className).toContain("border-b-0");
    expect(slot(container, "frame-tabs").textContent).toBe("الويب");
  });

  it("lets a caller scale the phone to another width", () => {
    const { container } = render(
      <Frame variant="phone" className="w-56">
        <span>Phone</span>
      </Frame>,
    );
    const frame = slot(container, "frame");
    expect(frame.className).toContain("w-56");
    expect(frame.className).not.toContain("w-72");
  });
});
