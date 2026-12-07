/**
 * Stackra file contract:
 * Purpose: proves the words the web FunnelChart, HeatmapChart and CalendarHeatmap write on their own follow the active
 *          locale (STA-3457): under an Arabic `ui` catalogue the funnel's "of the step before" line and the heat scale's
 *          "Less" / "More" are the Arabic catalogue's words, with no English left; and a caller's own words
 *          (`conversionLabel`, `lessLabel`, `moreLabel`) win over the catalogue in any locale.
 * Boundary: jsdom. `@stackra/i18n/react`'s `useTranslation` is a stand-in that formats with the real ICU engine over
 *           the shipped `ar/ui.json`, so the words come through `useUiText` exactly as under a mounted I18nProvider
 *           holding the `ui` namespace; React Aria's I18nProvider sets the Arabic locale and digits the charts read.
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); ADR 0060 (right-to-left); ADR 0403 (seven-language catalogues);
 *          ADR 0022 (test placement); STA-3457.
 */
// @vitest-environment jsdom
import { formatMessage } from "@stackra/i18n";
import { render, screen, within } from "@testing-library/react";
import type { ReactElement } from "react";
import { I18nProvider } from "react-aria-components";

import arabic from "../../../../assets/lang/ar/ui.json";
import { UI_KEYS } from "#core/constants/ui-keys.constant";
import { formatChartNumber } from "#core/functions/format-chart-number.function";
import { CalendarHeatmap } from "#react/calendar-heatmap/calendar-heatmap";
import { FunnelChart } from "#react/funnel-chart/funnel-chart";
import { HeatmapChart } from "#react/heatmap-chart/heatmap-chart";

/** Which catalogue the stand-in translator answers from on the next render. */
const provider = vi.hoisted(() => ({ isArabic: true }));

vi.mock("@stackra/i18n/react", async () => {
  // The real ICU engine, so the stand-in formats exactly as a mounted provider would.
  const i18n = await vi.importActual<{ formatMessage: typeof formatMessage }>("@stackra/i18n");
  const messages = { ui: arabic };
  return {
    useTranslation: () => {
      // No provider: useUiText falls back to the package's English catalogue.
      if (!provider.isArabic) throw new Error("no I18nProvider");
      return {
        t: (key: string, values?: Readonly<Record<string, unknown>>) =>
          i18n.formatMessage(messages, key as never, values, "ar"),
      };
    },
  };
});

/** Three funnel steps: 1000 → 250 (25%) → 100 (40%). */
const STAGES = [
  { key: "visit", label: "Visits", value: 1000 },
  { key: "cart", label: "Carts", value: 250 },
  { key: "buy", label: "Orders", value: 100 },
];

/** Three heatmap cells over two rows and two columns. */
const CELLS = [
  { day: "Mon", hour: "09", n: 3 },
  { day: "Mon", hour: "10", n: 12 },
  { day: "Tue", hour: "09", n: 0 },
];

/** Two days of activity. */
const DAYS = [
  { date: "2026-12-01", value: 2 },
  { date: "2026-12-03", value: 5 },
];

/** Renders `node` under React Aria's Arabic locale with Arabic-Indic digits, as the DesignSystemProvider would. */
const inArabic = (node: ReactElement) =>
  render(<I18nProvider locale="ar-u-nu-arab">{node}</I18nProvider>);

describe("chart words follow the locale (web, STA-3457)", () => {
  beforeEach(() => {
    provider.isArabic = true;
  });

  it("writes the funnel's conversion line from the Arabic catalogue", () => {
    inArabic(<FunnelChart stages={STAGES} label="المسار" />);
    const steps = within(screen.getByRole("list")).getAllByRole("listitem");
    // The catalogue's sentence around the share written in the locale's digits and percent sign.
    const share = formatChartNumber(0.25, "ar-u-nu-arab", { style: "percent" });
    const expected = formatMessage(
      { ui: arabic },
      UI_KEYS.ui.funnel_chart.conversion,
      { value: share },
      "ar",
    );
    expect(steps[1]?.textContent).toContain(expected);
    expect(steps[1]?.textContent).toContain("٢٥٪");
    expect(steps[1]?.textContent).toContain("من المرحلة السابقة");
    expect(screen.getByRole("list").textContent).not.toContain("of the step before");
  });

  it("writes the heat scale's ends from the Arabic catalogue on both heatmaps", () => {
    const { container, unmount } = inArabic(
      <HeatmapChart data={CELLS} xKey="hour" yKey="day" valueKey="n" label="الطلبات" />,
    );
    expect(container.textContent).toContain(arabic.chart.less);
    expect(container.textContent).toContain(arabic.chart.more);
    expect(container.textContent).not.toMatch(/\bLess\b|\bMore\b/u);
    unmount();
    const calendar = inArabic(<CalendarHeatmap values={DAYS} label="النشاط" />);
    expect(calendar.container.textContent).toContain(arabic.chart.less);
    expect(calendar.container.textContent).toContain(arabic.chart.more);
  });

  it("uses the caller's own words over the catalogue in any locale", () => {
    provider.isArabic = false;
    const funnel = render(
      <FunnelChart stages={STAGES} label="Checkout" conversionLabel={(share) => `${share} kept`} />,
    );
    const steps = within(screen.getByRole("list")).getAllByRole("listitem");
    expect(steps.map((step) => step.textContent)).toEqual([
      "Visits1,000",
      "Carts25025% kept",
      "Orders10040% kept",
    ]);
    funnel.unmount();
    const heatmap = render(
      <HeatmapChart
        data={CELLS}
        xKey="hour"
        yKey="day"
        valueKey="n"
        label="Orders"
        lessLabel="Quiet"
        moreLabel="Busy"
      />,
    );
    expect(heatmap.container.textContent).toContain("Quiet");
    expect(heatmap.container.textContent).toContain("Busy");
    expect(heatmap.container.textContent).not.toContain("Less");
    heatmap.unmount();
    const calendar = render(
      <CalendarHeatmap values={DAYS} label="Activity" lessLabel="Few" moreLabel="Many" />,
    );
    expect(calendar.container.textContent).toContain("Few");
    expect(calendar.container.textContent).toContain("Many");
  });
});
