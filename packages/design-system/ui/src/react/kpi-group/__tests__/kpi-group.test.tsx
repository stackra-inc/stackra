/**
 * Stackra file contract:
 * Purpose: proves the web `KpiGroup` is a named group on one card, holds every child in its own cell inside the
 *          `kpi-group` slot a theme selects (the cells are the slot's direct children, and the stats' own label and
 *          figure hooks sit inside it), marks the card root with `data-kpi-group` and keeps its HeroUI slot and
 *          classes (STA-3193).
 * Boundary: jsdom with real HeroUI; the theme CSS is not loaded, so attributes and classes are checked, not looks.
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); ADR 0022 (test placement); ADR 0537 (the hooks the line look selects).
 */
// @vitest-environment jsdom
// Traces to STA-3193 (ADR 0537, the neutral hooks).
import { render, screen } from "@testing-library/react";

import { KpiGroup } from "#react/kpi-group/kpi-group";
import { Stat } from "#react/stat/stat";

describe("KpiGroup (web)", () => {
  it("is one named group on a card, marked data-kpi-group, with the card's own slot and classes untouched", () => {
    const { container } = render(
      <KpiGroup label="This month" className="w-full">
        <Stat label="Revenue" value="184,200" />
        <Stat label="Orders" value="2,140" />
      </KpiGroup>,
    );
    const group = screen.getByRole("group", { name: "This month" });
    expect(group.getAttribute("data-slot")).toBe("card");
    expect(group.classList.contains("card")).toBe(true);
    expect(group.classList.contains("block")).toBe(true);
    expect(group.classList.contains("w-full")).toBe(true);
    expect(group.hasAttribute("data-kpi-group")).toBe(true);
    expect(container.querySelectorAll("[data-kpi-group]")).toHaveLength(1);
    expect(container.querySelectorAll('[data-slot="kpi-group"]')).toHaveLength(1);
  });

  it("marks the band inside the card, one cell per child as its direct children", () => {
    render(
      <KpiGroup label="This month">
        <Stat label="Revenue" value="184,200" />
        <Stat label="Orders" value="2,140" />
        <Stat label="Refunds" value="38" />
      </KpiGroup>,
    );
    const group = screen.getByRole("group", { name: "This month" });
    const band = group.querySelector<HTMLElement>('[data-slot="kpi-group"]');
    expect(band).not.toBeNull();
    expect(band?.children).toHaveLength(3);
    // Only the first cell has no divider, and the cells keep the classes they drew before the slot existed.
    const [first, second] = [...(band?.children ?? [])];
    expect(first?.className).not.toContain("@xl:border-s");
    expect(second?.className).toContain("@xl:border-s");
  });

  it("holds every stat's label and figure hook inside the band", () => {
    render(
      <KpiGroup label="This month">
        <Stat label="Revenue" value="184,200" />
        <Stat label="Orders" value="2,140" />
      </KpiGroup>,
    );
    const band = screen.getByRole("group").querySelector('[data-slot="kpi-group"]');
    const textsOf = (selector: string) =>
      [...(band?.querySelectorAll(selector) ?? [])].map((each) => each.textContent);
    expect(textsOf('[data-stat-part="label"]')).toEqual(["Revenue", "Orders"]);
    expect(textsOf('[data-slot="stat-value"]')).toEqual(["184,200", "2,140"]);
  });
});
