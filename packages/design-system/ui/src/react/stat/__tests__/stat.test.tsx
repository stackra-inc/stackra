/**
 * Stackra file contract:
 * Purpose: proves the web `Stat` shows its label before the figure, formats a number in the provider's locale, shows
 *          a string as given, and draws the badge only when it has one; that outside a `KpiGroup` band it draws exactly
 *          what it always did (classes, text, no-break space, a missing value); that inside a band it fits its
 *          figure, breaking only between a currency and its amount; and that it names its label and figure with the
 *          hooks a theme selects (`data-stat-part="label"`, beside HeroUI's own `typography` slot, and
 *          `data-slot="stat-value"`), in the plain tile and in the pressable one, without changing the classes or
 *          the slot it already drew (STA-3193).
 * Boundary: jsdom with real HeroUI; the locale comes from the design system's context.
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); ADR 0022 (test placement).
 */
// Traces to STA-3065 (ADR 0307 decision 18, as amended on 2026-12-03).
// @vitest-environment jsdom
// Traces to STA-3193 (ADR 0537, the neutral hooks).
import { render, screen } from "@testing-library/react";

import type { DesignSystemState } from "#contracts/types/design-system-state.type";
import { DesignSystemContext } from "#react/design-system-provider/design-system-context";
import { KpiGroup } from "#react/kpi-group/kpi-group";
import { Stat } from "#react/stat/stat";

/** A custom property of an element's style attribute (jsdom's style object is not relied on for `--` names). */
function styleVar(element: Element | null | undefined, name: string): string {
  const match = new RegExp(`${name}:\\s*([^;]+)`).exec(element?.getAttribute("style") ?? "");
  return match?.[1]?.trim() ?? "";
}

describe("Stat (web)", () => {
  it("shows the label before the figure, formatted in the provider's locale", () => {
    const { container } = render(
      <DesignSystemContext value={{ locale: "de-DE", resolvedMotion: "none" } as DesignSystemState}>
        <Stat label="Points" value={12_500} badge="Gold" />
      </DesignSystemContext>,
    );
    // The ticker draws the figure, then keeps a spoken copy for screen readers.
    expect(container.textContent).toBe("Points12.50012.500Gold");
  });

  it("shows text as given and draws no empty badge", () => {
    const { container } = render(<Stat label="Redeemed" value="−40" badge={undefined} />);
    expect(screen.getByText("−40")).toBeTruthy();
    expect(container.textContent).toBe("Redeemed−40");
  });

  it("outside a band draws exactly what it always drew: its classes, its steps and its no-break space", () => {
    const { container } = render(
      <Stat label="Revenue" value={"AED\u00A04,106,489.85"} trend={0.05} />,
    );
    // The class strings of origin/main (ebc2e42fc), taken from `git show origin/main:.../stat.tsx`.
    const body = container.firstElementChild;
    expect(body?.className).toBe("@container flex w-full flex-col gap-1 text-start");
    expect(body?.hasAttribute("style")).toBe(false);
    const figure = container.querySelector(".flex-wrap > span");
    expect(figure?.className).toBe(
      "text-xl font-semibold tabular-nums @[8rem]:text-2xl @[10rem]:text-(length:--text-metric) @[10rem]:tracking-(--text-metric--letter-spacing)",
    );
    // The text node, not Testing Library's normalised match: the no-break space is still there.
    expect(figure?.textContent).toBe("AED\u00A04,106,489.85");
  });

  it("outside a band draws a number and a missing value as it always did", () => {
    // Motion off, as in the first test: at the full level the ticker counts up from 0 and the text is mid-count.
    const { container } = render(
      <DesignSystemContext value={{ locale: "en-US", resolvedMotion: "none" } as DesignSystemState}>
        <Stat label="Orders" value={17_281} />
        <Stat label="None" value={null as unknown as string} />
      </DesignSystemContext>,
    );
    expect(container.textContent).toBe("Orders17,28117,281None");
    expect(container.querySelectorAll("[style]")).toHaveLength(0);
  });

  it("does not throw for a null or undefined value, in a band or not", () => {
    expect(() =>
      render(
        <KpiGroup label="Today">
          <Stat label="Null" value={null as unknown as string} />
          <Stat label="Undefined" value={undefined as unknown as string} />
        </KpiGroup>,
      ),
    ).not.toThrow();
    expect(screen.getByRole("group", { name: "Today" }).textContent).toBe("NullUndefined");
    expect(() =>
      render(<Stat label="Undefined" value={undefined as unknown as string} />),
    ).not.toThrow();
  });

  it("in a band draws its figure whole: no ellipsis, clip, word-break or width-cap class, and no title", () => {
    const { container } = render(
      <KpiGroup label="Today">
        <Stat label="Revenue" value="AED 4,106,489.85" trend={0.05} />
      </KpiGroup>,
    );
    const figure = container.querySelector(".flex-wrap > span");
    expect(figure?.textContent).toBe("AED 4,106,489.85");
    expect(figure?.className).not.toMatch(
      /truncate|ellipsis|text-clip|overflow-|max-w-|break-|wrap-|whitespace-/,
    );
    expect(container.querySelector("[title]")).toBeNull();
  });

  it("in a band sizes its figure by the widths it works out from the text, to fit its tile", () => {
    const { container } = render(
      <KpiGroup label="Today">
        <Stat label="Revenue" value="AED 4,106,489.85" />
      </KpiGroup>,
    );
    const stat = container.querySelector<HTMLElement>("[style*='--figure-whole']");
    const whole = Number(styleVar(stat, "--figure-whole"));
    const run = Number(styleVar(stat, "--figure-run"));
    // All of it is wider than its amount alone, and the amount is the widest piece.
    expect(whole).toBeGreaterThan(run);
    expect(run).toBeGreaterThan(6);
    // The size reads both, from the container's width: it never goes under 1rem or over the step.
    const figure = container.querySelector(".flex-wrap > span");
    expect(figure?.className).toContain("100cqw/var(--figure-whole)");
    expect(figure?.className).toContain("100cqw/var(--figure-run)");
    expect(figure?.className).toContain("[font-size:max(1rem,min(var(--figure-step),");
  });

  it("in a band allows a break between a currency and its amount only, and keeps any other no-break space", () => {
    const { container } = render(
      <KpiGroup label="Today">
        <Stat label="Revenue" value={"AED\u00A04,106,489.85"} />
        <Stat label="Count" value={"3\u00A0of\u00A05"} />
        <Stat label="Rate" value={"98,4\u00A0%"} />
      </KpiGroup>,
    );
    const figures = [...container.querySelectorAll(".flex-wrap > span")].map((f) => f.textContent);
    // textContent, not a text match: Testing Library would normalise the no-break space before comparing.
    expect(figures[0]).toBe("AED 4,106,489.85");
    expect(figures[0]).not.toContain("\u00A0");
    expect(figures[1]).toBe("3\u00A0of\u00A05");
    expect(figures[2]).toBe("98,4\u00A0%");
  });

  it("in a band works its widths out for a number too, as the provider writes it", () => {
    const { container } = render(
      <KpiGroup label="Today">
        <Stat label="Orders" value={17_281} />
      </KpiGroup>,
    );
    const stat = container.querySelector<HTMLElement>("[style*='--figure-run']");
    // 17,281: five digits and a separator, about 3.4em.
    expect(Number(styleVar(stat, "--figure-run"))).toBeCloseTo(3.4, 0);
  });

  it("works the trend out from the previous period and writes it under the figure", () => {
    render(<Stat label="Revenue" value={1200} previousValue={1000} />);
    expect(screen.getByText("+20%")).toBeTruthy();
    expect(screen.getByText("Previous period: 1,000")).toBeTruthy();
  });

  it("keeps a given trend over the worked-out one", () => {
    render(<Stat label="Revenue" value={1200} previousValue={1000} trend={0.05} />);
    expect(screen.getByText("+5%")).toBeTruthy();
  });

  it("names the label and the figure with the hooks a theme selects, keeping the classes it drew", () => {
    const { container } = render(<Stat label="Redeemed" value="−40" />);
    const label = container.querySelector('[data-stat-part="label"]');
    const value = container.querySelector('[data-slot="stat-value"]');
    expect(container.querySelectorAll('[data-stat-part="label"]')).toHaveLength(1);
    expect(container.querySelectorAll('[data-slot="stat-value"]')).toHaveLength(1);
    expect(label?.textContent).toBe("Redeemed");
    expect(value?.textContent).toBe("−40");
    // The label is still HeroUI's small body text, with HeroUI's own slot, so a caller's `[data-slot="typography"]`
    // still matches it; the figure still has its own classes. Only the hook attributes are new.
    expect(label?.getAttribute("data-slot")).toBe("typography");
    expect(label?.getAttribute("data-type")).toBe("body-sm");
    expect(label?.classList.contains("typography")).toBe(true);
    expect(value?.classList.contains("tabular-nums")).toBe(true);
    expect(value?.classList.contains("font-semibold")).toBe(true);
  });

  it("keeps both hooks when the whole tile is one button", () => {
    const { container } = render(<Stat label="Orders" value="2,140" onPress={() => {}} />);
    const button = screen.getByRole("button");
    expect(button.querySelector('[data-stat-part="label"]')?.textContent).toBe("Orders");
    expect(button.querySelector('[data-slot="stat-value"]')?.textContent).toBe("2,140");
    expect(container.querySelectorAll("[data-slot^='stat-']")).toHaveLength(1);
    expect(container.querySelectorAll("[data-stat-part]")).toHaveLength(1);
  });
});
