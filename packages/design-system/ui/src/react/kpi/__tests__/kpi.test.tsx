/**
 * Stackra file contract:
 * Purpose: proves the web `TrendChip` reads its change in words with the comparison and colours by the better
 *          direction, and the web `Stat` draws its trend, target and drill-down button; and that a `KpiGroup` tells the
 *          `Stat`s and `Kpi`s in it, through its context, to declare the width their figure needs, and lays its tiles out
 *          as two to a row, one row from `@xl`.
 * Boundary: jsdom with real HeroUI and English words. jsdom lays nothing out, so the hook-ups and the classes are
 *           proved here and the layout itself in a real browser by `kpi-group.e2e.test.ts`.
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); ADR 0022 (test placement); STA-1371; STA-3065.
 */
// Traces to STA-3065 (ADR 0307 decision 18, as amended on 2026-12-03).
// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";

import { KpiGroup } from "#react/kpi-group/kpi-group";
import { Kpi } from "#react/kpi/kpi";
import { TrendChip } from "#react/kpi/trend-chip";
import { Stat } from "#react/stat/stat";

describe("TrendChip (web)", () => {
  it("reads the change in words, with the comparison", () => {
    render(<TrendChip value={0.124} comparison="vs last month" />);
    expect(screen.getByText("Up 12.4%, vs last month")).toBeTruthy();
    expect(screen.getByText("+12.4%")).toBeTruthy();
  });

  it("says no change for zero", () => {
    render(<TrendChip value={0} />);
    expect(screen.getByText("No change")).toBeTruthy();
  });
});

describe("Stat (web) KPI extras", () => {
  it("shows the trend and the target, and drills down on press", () => {
    const onPress = vi.fn();
    render(
      <Stat
        label="Revenue"
        value={800}
        trend={-0.05}
        better="down"
        target={1000}
        onPress={onPress}
      />,
    );
    expect(screen.getByText("Down 5%")).toBeTruthy();
    expect(screen.getByText("Target 1,000")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /^Revenue/, description: "Open Revenue" }));
    expect(onPress).toHaveBeenCalledOnce();
  });
});

/** A custom property of an element's style attribute (jsdom's style object is not relied on for `--` names). */
function styleVar(element: Element | null | undefined, name: string): string {
  const match = new RegExp(`${name}:\\s*([^;]+)`).exec(element?.getAttribute("style") ?? "");
  return match?.[1]?.trim() ?? "";
}

/** The row of tiles inside a band's card. */
function rowOf(group: HTMLElement): HTMLElement {
  const row = group.firstElementChild?.firstElementChild;
  if (!(row instanceof HTMLElement)) throw new Error("the band has no row");
  return row;
}

/** What a tile in a band declares: the element that has the figure widths as style (a `Stat` or a `Kpi` card). */
function declarersIn(group: HTMLElement): HTMLElement[] {
  return [...group.querySelectorAll<HTMLElement>("[style*='--figure-run']")];
}

describe("Kpi and KpiGroup (web)", () => {
  it("draws a stat in a card with a hidden icon, and groups several under one name", () => {
    const { container } = render(
      <KpiGroup label="Today" className="x-group">
        <Kpi label="Orders" value={12} icon="check" className="x-kpi" />
        <Kpi label="Refunds" value={1} />
      </KpiGroup>,
    );
    const group = screen.getByRole("group", { name: "Today" });
    expect(group.className).toContain("x-group");
    expect(screen.getByText("Orders")).toBeTruthy();
    expect(screen.getByText("Refunds")).toBeTruthy();
    expect(container.querySelectorAll("span[aria-hidden]").length).toBeGreaterThan(0);
    expect(container.querySelector(".x-kpi")).not.toBeNull();
    const cells = [...rowOf(group).children];
    expect(cells).toHaveLength(2);
    expect(cells[1]?.className).toContain("@xl:border-s");
    expect(cells[0]?.className).not.toContain("@xl:border-s");
  });

  it("keeps two to a row below @xl and one row from @xl, as a wrapping row", () => {
    render(
      <KpiGroup label="Today">
        <Kpi label="Orders" value={12} />
        <Kpi label="Refunds" value={1} />
      </KpiGroup>,
    );
    const row = rowOf(screen.getByRole("group", { name: "Today" }));
    expect(row.className).toContain("flex-wrap");
    const tile = row.firstElementChild;
    // Half the row by default; from @xl a share of the one row.
    expect(tile?.className).toContain("basis-1/2");
    expect(tile?.className).toContain("@xl:basis-0");
    expect(tile?.className).toContain("@xl:grow");
    // No `min-w-0`: the least width a tile shrinks to is the one its figure declares, so a row that cannot give it that
    // wraps instead of squeezing it (with `min-w-0` every tile would shrink to fit and nothing would ever wrap).
    expect(tile?.className).not.toMatch(/(^|\s)min-w-0(\s|$)/);
    expect(tile?.className).toContain("max-w-full");
    // Dividers are pulled 1px out of a sideways clip, so a wrapped row's first one is not seen.
    expect(row.className).toContain("@xl:-ms-px");
    expect(row.parentElement?.className).toContain("overflow-x-clip");
  });

  it("tells a Stat in a band, through the band's context, to declare the width its figure needs", () => {
    render(
      <KpiGroup label="Today">
        <Stat label="Revenue" value="AED 4,106,489.85" />
      </KpiGroup>,
    );
    const [stat] = declarersIn(screen.getByRole("group", { name: "Today" }));
    expect(stat?.className).toContain("min-w-[max(3.25rem,calc(var(--figure-run)*1rem))]");
    // The widest piece, the amount: 9 digits and 3 separators, a little over its 6.3em.
    const run = Number(styleVar(stat, "--figure-run"));
    expect(run).toBeGreaterThan(6);
    expect(run).toBeLessThan(7.5);
  });

  it("does not declare a width for a Stat that is not in a band", () => {
    const { container } = render(<Stat label="Revenue" value="AED 4,106,489.85" />);
    expect(container.querySelector("[style*='--figure-']")).toBeNull();
    expect(container.querySelector("[class*='min-w-[']")).toBeNull();
  });

  it("tells a Kpi in a band the same, and counts its icon in full when the figure is over 10em", () => {
    render(
      <KpiGroup label="Today">
        <Kpi label="Orders" value={12} />
        <Kpi label="Refunds" value={1} icon="check" />
      </KpiGroup>,
    );
    const kpis = [...rowOf(screen.getByRole("group", { name: "Today" })).children].map((tile) =>
      tile.querySelector<HTMLElement>("[data-slot='card'] > .\\@container"),
    );
    expect(kpis[0]?.className).toContain("min-w-[max(3.25rem,calc(var(--figure-run)*1rem))]");
    // From the first hundredth over 10em the whole 3rem: (run - 10) * 1000rem, held between 0 and 3rem.
    expect(kpis[1]?.className).toContain("clamp(0rem,calc((var(--figure-run)-10)*1000rem),3rem)");
    expect(styleVar(kpis[0], "--figure-run")).not.toBe("");
  });

  it("outside a band a Kpi draws exactly what it always drew: its classes and its text", () => {
    const { container } = render(
      <Kpi label="Revenue" value={"AED\u00A04,106,489.85"} icon="check" />,
    );
    // The class string of origin/main (ebc2e42fc), taken from `git show origin/main:.../kpi.tsx`.
    const card = container.querySelector<HTMLElement>("[data-slot='card'] > .\\@container");
    expect(card?.className).toBe("@container");
    expect(card?.hasAttribute("style")).toBe(false);
    expect(container.querySelector("[style*='--figure-']")).toBeNull();
    expect(container.querySelector(".flex-wrap > span")?.textContent).toBe("AED\u00A04,106,489.85");
    expect(container.querySelector(".flex-wrap > span")?.className).toBe(
      "text-xl font-semibold tabular-nums @[8rem]:text-2xl @[10rem]:text-(length:--text-metric) @[10rem]:tracking-(--text-metric--letter-spacing)",
    );
  });

  it("in a band draws a long figure whole: no ellipsis, clip or word-break class, no title, a break only after the currency", () => {
    render(
      <KpiGroup label="Today">
        <Kpi label="Revenue" value={"AED\u00A04,106,489.85"} />
      </KpiGroup>,
    );
    const group = screen.getByRole("group", { name: "Today" });
    const figure = group.querySelector(".flex-wrap > span");
    // textContent, not a text match: Testing Library would normalise the no-break space before comparing.
    expect(figure?.textContent).toBe("AED 4,106,489.85");
    expect(figure?.textContent).not.toContain("\u00A0");
    expect(figure?.className).toContain("tabular-nums");
    expect(figure?.className).not.toMatch(
      /truncate|ellipsis|text-clip|overflow-|max-w-|break-|wrap-|whitespace-/,
    );
    expect(group.querySelector("[title]")).toBeNull();
  });

  it("has declarers in a band, one per Stat and two per Kpi, and none outside one", () => {
    const { container } = render(
      <>
        <KpiGroup label="Today">
          <Stat label="A" value={1} />
          <Kpi label="B" value={2} />
        </KpiGroup>
        <div data-testid="outside">
          <Stat label="C" value={3} />
          <Kpi label="D" value={4} icon="check" />
        </div>
      </>,
    );
    // In the band: the Stat's container; the Kpi's card and the Stat inside it.
    expect(declarersIn(screen.getByRole("group", { name: "Today" }))).toHaveLength(3);
    // Outside it: the same components declare nothing.
    const outside = screen.getByTestId("outside");
    expect(declarersIn(outside)).toHaveLength(0);
    expect(outside.querySelector("[class*='min-w-[']")).toBeNull();
    expect(container.querySelectorAll("[style*='--figure-']")).toHaveLength(3);
  });
});
