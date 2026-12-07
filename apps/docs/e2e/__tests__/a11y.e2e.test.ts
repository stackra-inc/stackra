/**
 * Stackra file contract:
 * Purpose: the docs site's accessibility check (launch E3, STA-3392): a fixed sample of pages (home, quickstart, a
 *          design-system page, a standard, a runbook, an ADR, a customer page and the 404 page, at an English and an
 *          Arabic path; the Arabic home and three Arabic pages) opened in light and dark must pass axe over WCAG 2.0
 *          to 2.2, A and AA, with no serious or critical violation (`toHaveNoViolations`, ADR 0183 decision 2), log no
 *          console error (the house `test` fixture; the 404 page alone allows the console line its own 404 status
 *          prints), carry `lang` and `dir` on <html> for their locale (Arabic `ar`/`rtl`, English `en`/`ltr`; the 404
 *          page is English at every path) and show a level-1 heading. Minor and
 *          moderate findings are attached to the report, not failed, until the baseline is clean (the CI runbook,
 *          "Accessibility check"). A serious or critical finding whose fix is too big for now is listed in BASELINE
 *          (rule, page, reason, issue): it is attached to the report instead of failing, and an entry that no longer
 *          occurs fails its page until it is removed, so the list only shrinks. An unknown path, under /ar too,
 *          hydrates as the 404 page (its title kept, no React error) rather than the error screen. Arabic pages also
 *          show Fumadocs's interface in Arabic: the search button's name and the language switch's (STA-3395, where
 *          the strings were keyed under names Fumadocs no longer reads and the Arabic pages kept English labels).
 * Boundary: the prerendered site under `scripts/serve-site/serve-site.ts`; Chromium only; reads pages, types and signs
 *           in to nothing. A page added to the sample is one line in PAGES.
 * Runtime: node
 * Governing contract: ADR 0183 (decision 2); ADR 0514 (the docs site); ADR 0182 (test tiers); ADR 0022 (test placement,
 *                     the app e2e exception); STA-3395 (the 404 page hydrates as itself; Arabic interface strings).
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
  { path: "/runbooks/security-testing", lang: "en", status: 200 },
  { path: "/adr/0302-stackra-design-system-tokens-ui-and-the-playground", lang: "en", status: 200 },
  { path: "/customers/install", lang: "en", status: 200 },
  { path: "/no-such-page", lang: "en", status: 404 },
  // One 404.html, prerendered in the default locale, answers every unknown path, so the 404 page under /ar is English
  // and left to right too: the shell must not hydrate an Arabic document over it (STA-3395).
  { path: "/ar/no-such-page", lang: "en", status: 404 },
  { path: "/ar", lang: "ar", status: 200 },
  { path: "/ar/design-system", lang: "ar", status: 200 },
  { path: "/ar/cli", lang: "ar", status: 200 },
  { path: "/ar/programming-model", lang: "ar", status: 200 },
];

const SCHEMES = ["light", "dark"] as const;

/** A serious or critical axe finding accepted while its fix is open. */
interface KnownFinding {
  /** The axe rule id (`document-title`). */
  readonly rule: string;
  /** The sample page it occurs on, as in PAGES. */
  readonly path: string;
  /** Why it is accepted for now, and where the fix belongs. */
  readonly reason: string;
  /** The issue that tracks the fix. */
  readonly issue: string;
}

/**
 * The serious and critical findings that do not fail the suite yet. Add one only when the fix is too big for the pull
 * request that found it, with the reason and the issue; never for a finding a component or the site's CSS can fix.
 * Each entry must still occur on its page in every scheme: a fixed finding fails until its entry is removed.
 */
const BASELINE: readonly KnownFinding[] = [];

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

  // Baselined serious findings: each must still occur here (a fixed one is removed from BASELINE), and is attached to
  // the report with its reason instead of failing the page.
  const known = BASELINE.filter((entry) => entry.path === sample.path);
  for (const entry of known)
    expect(
      report.violations.some((violation) => violation.id === entry.rule),
      `the baselined ${entry.rule} on ${entry.path} no longer occurs: remove it from BASELINE`,
    ).toBe(true);
  const accepted = report.violations.filter((violation) =>
    known.some((entry) => entry.rule === violation.id),
  );
  if (accepted.length > 0)
    await testInfo.attach("axe-baseline.json", {
      body: JSON.stringify({ baseline: known, violations: accepted }, null, 2),
      contentType: "application/json",
    });
  expect({
    violations: report.violations.filter((violation) => !accepted.includes(violation)),
  }).toHaveNoViolations();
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

  // STA-3395: the prerendered 404 page came from a "/404" route while the client matched the splat at an unknown path,
  // so React threw hydration error #418 and the root ErrorBoundary ("Something went wrong", no <title>) replaced the
  // page. The console is allowed for the document's own 404 above, so any other error is collected here.
  for (const sample of PAGES.filter((entry) => entry.status === 404))
    test(`${sample.path} hydrates as the 404 page, with its title and no React error`, async ({
      page,
    }) => {
      const errors: string[] = [];
      page.on("console", (message) => {
        if (message.type() === "error" && !message.text().startsWith("Failed to load resource"))
          errors.push(message.text());
      });
      page.on("pageerror", (error) => {
        errors.push(error.message);
      });
      await page.goto(sample.path, { waitUntil: "networkidle" });
      // Hydrated: React has attached its fiber to the heading the prerendered HTML holds.
      await page.waitForFunction(() => {
        const heading = document.querySelector("h1");
        return (
          heading !== null && Object.keys(heading).some((key) => key.startsWith("__reactFiber$"))
        );
      });
      await expect(page).toHaveTitle(/^Page not found · /);
      await expect(page.getByRole("heading", { level: 1 }).first()).toHaveText("Page not found");
      await expect(page.getByText("Something went wrong")).toHaveCount(0);
      expect(errors, "browser console errors other than the document's 404").toEqual([]);
    });
});

test.describe("the Arabic interface", () => {
  // Fumadocs looks its labels up under keys such as "Open Search(search trigger)(aria-label)"; a string keyed any other
  // way is never shown, and the Arabic page silently keeps the English label. gen's DOCS_LOCALE_UI holds the strings.
  for (const sample of PAGES.filter((entry) => entry.lang === "ar"))
    test(`the search and language switch on ${sample.path} are labelled in Arabic`, async ({
      page,
    }) => {
      await page.goto(sample.path, { waitUntil: "load" });
      // The search button (Fumadocs's SearchTrigger, `data-search`) is named by its aria-label.
      await expect(page.locator("[data-search]").first()).toHaveAttribute(
        "aria-label",
        "افتح البحث",
      );
      // The language switch is named "<language> — <choose a language>" by the site's root.tsx, in the page's language.
      await expect(page.locator('[aria-label="العربية — اختر اللغة"]').first()).toBeAttached();
    });
});
