/**
 * Stackra file contract:
 * Purpose: proves the web `Stat` shows its label before the figure, formats a number in the provider's locale, shows
 *          a string as given, and draws the badge only when it has one; names its label and figure with the
 *          `stat-label` and `stat-value` slots a theme selects, in the plain tile and in the pressable one, without
 *          changing the classes it already drew (STA-3193).
 * Boundary: jsdom with real HeroUI; the locale comes from the design system's context.
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); ADR 0022 (test placement).
 */
// @vitest-environment jsdom
// @covers sta-3192:FR-002 sta-3192:FR-023 sta-3192:P-002
import { render, screen } from "@testing-library/react";

import type { DesignSystemState } from "#contracts/types/design-system-state.type";
import { DesignSystemContext } from "#react/design-system-provider/design-system-context";
import { Stat } from "#react/stat/stat";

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

  it("works the trend out from the previous period and writes it under the figure", () => {
    render(<Stat label="Revenue" value={1200} previousValue={1000} />);
    expect(screen.getByText("+20%")).toBeTruthy();
    expect(screen.getByText("Previous period: 1,000")).toBeTruthy();
  });

  it("keeps a given trend over the worked-out one", () => {
    render(<Stat label="Revenue" value={1200} previousValue={1000} trend={0.05} />);
    expect(screen.getByText("+5%")).toBeTruthy();
  });

  it("names the label and the figure with the slots a theme selects, keeping the classes it drew", () => {
    const { container } = render(<Stat label="Redeemed" value="−40" />);
    const label = container.querySelector('[data-slot="stat-label"]');
    const value = container.querySelector('[data-slot="stat-value"]');
    expect(container.querySelectorAll('[data-slot="stat-label"]')).toHaveLength(1);
    expect(container.querySelectorAll('[data-slot="stat-value"]')).toHaveLength(1);
    expect(label?.textContent).toBe("Redeemed");
    expect(value?.textContent).toBe("−40");
    // The label is still HeroUI's small body text and the figure still has its own classes: only the slot name is new.
    expect(label?.getAttribute("data-type")).toBe("body-sm");
    expect(label?.classList.contains("typography")).toBe(true);
    expect(value?.classList.contains("tabular-nums")).toBe(true);
    expect(value?.classList.contains("font-semibold")).toBe(true);
  });

  it("keeps both slots when the whole tile is one button", () => {
    const { container } = render(<Stat label="Orders" value="2,140" onPress={() => {}} />);
    const button = screen.getByRole("button");
    expect(button.querySelector('[data-slot="stat-label"]')?.textContent).toBe("Orders");
    expect(button.querySelector('[data-slot="stat-value"]')?.textContent).toBe("2,140");
    expect(container.querySelectorAll("[data-slot^='stat-']")).toHaveLength(2);
  });
});
