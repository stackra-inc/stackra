/**
 * Stackra file contract:
 * Purpose: the e2e page of `KpiGroup`, served by the package e2e harness at `/kpi-group`: a band of six tiles whose
 *          first figure is a long money amount written the way `Intl` writes it (a no-break space after the code), a
 *          band of `Kpi` cards with an icon, and a band of five tiles with a 20-character figure.
 * Boundary: test only; the harness renders the default export into `#root`. No provider and no network. The layout of
 *           the page is inline style, not a class, so it does not depend on the stylesheet that the components do.
 * Runtime: browser (Playwright, through the gen-written Vite harness)
 * Governing contract: ADR 0022 (amendment of 2026-11-09: package e2e); ADR 0302; STA-3065.
 */
import { Kpi } from "#react/kpi/kpi";
import { KpiGroup } from "#react/kpi-group/kpi-group";
import { Stat } from "#react/stat/stat";

/** The figures under test. */
export default function KpiGroupPage() {
  return (
    <main style={{ padding: 24, display: "grid", gap: 24 }}>
      <KpiGroup label="This month">
        <Stat label="Revenue" value={"AED 4,106,489.85"} trend={0.124} />
        <Stat label="Orders" value={17_281} trend={0.06} />
        <Stat label="Conversion" value="3.4%" trend={-0.012} />
        <Stat label="Refunds" value={38} trend={0.18} better="down" />
        <Stat label="Average basket" value={"AED 12,480.00"} trend={0.02} />
        <Stat label="Active customers" value={9412} trend={0.03} />
      </KpiGroup>
      <KpiGroup label="Cards">
        <Kpi label="Revenue" value={"AED 4,106,489.85"} trend={0.124} icon="check" />
        <Kpi label="Orders" value={17_281} trend={0.06} icon="check" />
        <Kpi label="Conversion" value="98.4%" trend={-0.012} icon="check" />
        <Kpi label="Customers" value="1,204" trend={0.03} icon="check" />
      </KpiGroup>
      <KpiGroup label="Receivables">
        <Stat label="Total receivables" value={"AED 1,234,567,890.12"} trend={0.06} />
        <Stat label="Revenue" value={"AED 4,106,489.85"} trend={0.124} />
        <Stat label="Average basket" value={"AED 12,480.00"} trend={0.02} />
        <Stat label="Conversion" value="98.4%" trend={-0.012} />
        <Stat label="Active customers" value="1,204" trend={0.03} />
      </KpiGroup>
    </main>
  );
}
