/**
 * Stackra file contract:
 * Purpose: the docs site's accessibility check (launch E3, STA-3392): a fixed sample of pages (home, quickstart, a
 *          design-system page, a standard, a runbook, an ADR, a customer page and the 404 page; the Arabic home and
 *          three Arabic pages) opened in light and dark must pass axe over WCAG 2.0 to 2.2, A and AA, with no serious
 *          or critical violation (`toHaveNoViolations`, ADR 0183 decision 2), log no console error (the house `test`
 *          fixture; the 404 page alone allows the console line its own 404 status prints), carry `lang` and `dir` on
 *          <html> for their locale (Arabic `ar`/`rtl`, English `en`/`ltr`) and show a level-1 heading. Minor and
 *          moderate findings are attached to the report, not failed, until the baseline is clean (the CI runbook,
 *          "Accessibility check").
 * Boundary: the prerendered site under `scripts/serve-site/serve-site.ts`; Chromium only; reads pages, types and signs
 *           in to nothing. A page added to the sample is one line in PAGES.
 * Runtime: node
 * Governing contract: ADR 0183 (decision 2); ADR 0514 (the docs site); ADR 0182 (test tiers); ADR 0022 (test placement,
 *                     the app e2e exception).
 */
import type { Page, TestInfo } from "@playwright/test";
import { axe, expect, test } from "@stackra/testing/e2e";

/** One page of the sample: its path, its locale and the status the server must answer. */
interface SamplePage {
  readonly path: string;
  readonly lang: "en" | "ar";
  readonly status: 200 | 404;
}

/** The pages checked: every page kind the site renders, in both languages where a translation exists. */
const PAGES: readonly SamplePage[] = [
  { path: "/", lang: "en", status: 200 },
  { path: "/quickstart", lang: "en", status: 200 },
  { path: "/design-system", lang: "en", status: 200 },
  { path: "/standards/ui-and-accessibility", lang: "en", status: 200 },
  { path: "/runbooks/ci", lang: "en", status: 200 },
  { path: "/adr/0302-stackra-design-system-tokens-ui-and-the-playground", lang: "en", status: 200 },
  { path: "/customers/install", lang: "en", status: 200 },
  { path: "/no-such-page", lang: "en", status: 404 },
  { path: "/ar", lang: "ar", status: 200 },
  { path: "/ar/design-system", lang: "ar", status: 200 },
  { path: "/ar/cli", lang: "ar", status: 200 },
  { path: "/ar/programming-model", lang: "ar", status: 200 },
];

const SCHEMES = ["light", "dark"] as const;

/** Opens `sample` in `scheme`, checks its status, language, direction and heading, then runs axe. */
async function check(
  browser: Page,
  sample: SamplePage,
  scheme: (typeof SCHEMES)[number],
  testInfo: TestInfo,
): Promise<void> {
  await browser.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
  const response = await browser.goto(sample.path, { waitUntil: "load" });
  expect(response?.status(), `status of ${sample.path}`).toBe(sample.status);

  // The document says its language and direction: Arabic pages are right to left (launch E4).
  const html = browser.locator("html");
  await expect(html).toHaveAttribute("lang", sample.lang);
  await expect(html).toHaveAttribute("dir", sample.lang === "ar" ? "rtl" : "ltr");
  await expect(browser.getByRole("heading", { level: 1 }).first()).toBeVisible();

  const report = await axe(browser);
  // The findings that do not fail yet go into the report, so the baseline can be burned down from the artifact.
  const advisory = report.violations.filter(
    (violation) => violation.impact !== "serious" && violation.impact !== "critical",
  );
  if (advisory.length > 0)
    await testInfo.attach("axe-minor-and-moderate.json", {
      body: JSON.stringify(advisory, null, 2),
      contentType: "application/json",
    });
  expect(report).toHaveNoViolations();
}

for (const sample of PAGES.filter((entry) => entry.status === 200))
  for (const scheme of SCHEMES)
    test(`axe finds no serious or critical issue on ${sample.path} in ${scheme}`, async ({
      page,
    }, testInfo) => {
      await check(page, sample, scheme, testInfo);
    });

test.describe("the 404 page", () => {
  // Chromium logs the document's own 404 response as a console error ("Failed to load resource"); that is the status
  // under test, not a fault of the page.
  test.use({ consoleErrors: "allow" });
  for (const sample of PAGES.filter((entry) => entry.status === 404))
    for (const scheme of SCHEMES)
      test(`axe finds no serious or critical issue on ${sample.path} in ${scheme}`, async ({
        page,
      }, testInfo) => {
        await check(page, sample, scheme, testInfo);
      });
});
