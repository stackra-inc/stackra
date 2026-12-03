/**
 * Stackra file contract:
 * Purpose: the tab bar route's own end-to-end checks of the web `TabBar` as a floating pill: a fixed pill of three
 *          tabs is 272 by 62 CSS pixels, centred and 20 px above the bottom edge at 320, 360 and 402 px wide; the five
 *          tabs of the main example keep at least 20 px from each side and every tab is at least 56 px high and 24 px
 *          wide; in Arabic the first tab sits at the right of the last; the badge sits at the icon's inline end inside
 *          the lozenge; under forced colours the pill and the current lozenge draw a border; the pill is opaque under
 *          reduced transparency in the glass material; and axe finds nothing (violations or incomplete) on the route in
 *          the solid, frosted, glass and liquid materials, light and dark, English and Arabic.
 * Boundary: the production build under `vite preview`; Chromium only. Chromium cannot emulate a safe-area inset, so
 *           the inset is 0 here and the pill's bottom offset is its 20 px floor; the inset path is checked by hand in
 *           Safari on the iOS 26.5 simulator (SC-004).
 * Runtime: node
 * Governing contract: ADR 0302 (decision 5); ADR 0317 (as amended on 2026-12-03); ADR 0320 (decisions 4 and 8); ADR
 *          0060 (light, dark, RTL); ADR 0182 (test tiers); ADR 0022 (test placement); WCAG 2.2 SC 1.3.1, 2.5.8 and
 *          4.1.2; STA-3125.
 */
// @covers sta-3125:FR-002 sta-3125:FR-006 sta-3125:FR-008 sta-3125:AC-003 sta-3125:AC-004 sta-3125:AC-007 sta-3125:AC-008 sta-3125:AC-009 sta-3125:P-002 sta-3125:P-006 sta-3125:P-008 sta-3125:NFR-001 sta-3125:SC-002
import { expect, test, type Locator, type Page } from "@playwright/test";
import { MaterialMode } from "@stackra/tokens/contracts";

import { example } from "../support/example.function";
import { expectNoAxeFindings } from "../support/expect-no-axe-findings.function";
import { pageTitle } from "../support/page-title.function";
import { SCHEMES } from "../support/schemes.constant";

const LOCALES = ["en", "ar"] as const;
const WIDTHS = [320, 360, 402] as const;

/** Opens the tab bar route (in a material mode when one is given) and waits for its heading. */
const open = async (page: Page, scheme: string, locale: string, material?: string) => {
  await page.emulateMedia({ colorScheme: scheme as "light" | "dark", reducedMotion: "reduce" });
  const mode = material === undefined ? "" : `&material=${material}`;
  await page.goto(`/tab-bar?scheme=${scheme}&locale=${locale}${mode}`);
  await expect(
    page.getByRole("heading", { level: 1, name: pageTitle("Tab bar", locale) }),
  ).toBeVisible();
};

const boxOf = async (locator: Locator) => {
  const box = await locator.boundingBox();
  if (!box) throw new Error("the element has no box");
  return box;
};

/** The alpha (0 to 255) of a colour property an element computes, read off a canvas so any CSS colour form reads. */
const paintedAlpha = (locator: Locator, property: "backgroundColor" | "borderTopColor") =>
  locator.evaluate((element, name) => {
    const context = document.createElement("canvas").getContext("2d");
    if (!context) throw new Error("no 2d canvas");
    context.fillStyle = getComputedStyle(element)[name];
    context.fillRect(0, 0, 1, 1);
    return context.getImageData(0, 0, 1, 1).data[3];
  }, property);

/** The lozenge of a tab: the first span of its link. */
const lozengeOf = (link: Locator) => link.locator(":scope > span").first();

/** The main example's pill (five tabs, in the flow). */
const mainBar = (page: Page) =>
  example(page, "usage").getByRole("navigation", { name: "Main", exact: true });

for (const width of WIDTHS)
  test(`a fixed pill of three tabs is 272 by 62, centred, 20 px above the edge at ${width} px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 874 });
    await open(page, "light", "en");
    const bar = example(page, "fixed").getByRole("navigation", {
      name: "Phone navigation",
      exact: true,
    });
    await expect(bar).toBeVisible();
    const box = await boxOf(bar);
    expect(box.width).toBeCloseTo(272, 0);
    expect(box.height).toBeCloseTo(62, 0);
    // Centred: the gaps to the left and right edges of the viewport are equal.
    expect(Math.abs(box.x - (width - (box.x + box.width)))).toBeLessThanOrEqual(1);
    // Chromium's bottom safe-area inset is 0, so the offset is the 20 px floor.
    expect(874 - (box.y + box.height)).toBeCloseTo(20, 0);
    for (const link of await bar.getByRole("link").all())
      expect((await boxOf(link)).height).toBeCloseTo(62, 0);
  });

for (const width of WIDTHS)
  test(`five tabs keep 20 px from each side and every tab is 56 by 24 or more at ${width} px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 874 });
    await open(page, "light", "en");
    const bar = mainBar(page);
    await expect(bar).toBeVisible();
    const box = await boxOf(bar);
    expect(box.x).toBeGreaterThanOrEqual(20);
    expect(width - (box.x + box.width)).toBeGreaterThanOrEqual(20);
    const links = await bar.getByRole("link").all();
    expect(links).toHaveLength(5);
    for (const link of links) {
      const tab = await boxOf(link);
      expect(tab.height).toBeGreaterThanOrEqual(56);
      expect(tab.width).toBeGreaterThanOrEqual(24);
    }
  });

test("in Arabic the first tab sits at the right of the last", async ({ page }) => {
  await open(page, "light", "ar");
  const links = example(page, "arabic").getByRole("navigation").getByRole("link");
  await expect(links).toHaveCount(5);
  const first = await boxOf(links.first());
  const last = await boxOf(links.last());
  expect(first.x).toBeGreaterThan(last.x);
});

for (const locale of LOCALES)
  test(`the badge sits at the icon's inline end inside the lozenge in ${locale}`, async ({
    page,
  }) => {
    await open(page, "light", locale);
    const scope = locale === "en" ? mainBar(page) : example(page, "arabic").getByRole("navigation");
    const badge = scope.locator("[data-count]").first();
    await expect(badge).toBeVisible();
    const link = badge.locator("xpath=ancestor::a[1]");
    const icon = await boxOf(badge.locator("xpath=.."));
    const dot = await boxOf(badge);
    const lozenge = await boxOf(lozengeOf(link));
    const dotCentre = dot.x + dot.width / 2;
    const iconCentre = icon.x + icon.width / 2;
    // The inline end is the right in English and the left in Arabic.
    if (locale === "en") expect(dotCentre).toBeGreaterThan(iconCentre);
    else expect(dotCentre).toBeLessThan(iconCentre);
    expect(dot.x).toBeGreaterThanOrEqual(lozenge.x);
    expect(dot.x + dot.width).toBeLessThanOrEqual(lozenge.x + lozenge.width);
  });

test("under forced colours the pill and the current lozenge draw a border", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active" });
  await page.goto("/tab-bar?scheme=light&locale=en");
  await expect(
    page.getByRole("heading", { level: 1, name: pageTitle("Tab bar", "en") }),
  ).toBeVisible();
  const bar = mainBar(page);
  await expect(bar).toBeVisible();
  const edge = await bar.evaluate((element) => getComputedStyle(element).borderTopWidth);
  expect(Number.parseFloat(edge)).toBeGreaterThanOrEqual(1);
  const current = lozengeOf(bar.locator('a[aria-current="page"]'));
  const mark = await current.evaluate((element) => getComputedStyle(element).borderTopWidth);
  expect(Number.parseFloat(mark)).toBeGreaterThanOrEqual(1);
});

test("the glass pill is opaque under reduced transparency", async ({ page }) => {
  // Playwright cannot emulate prefers-reduced-transparency yet; the DevTools protocol can.
  const devtools = await page.context().newCDPSession(page);
  await devtools.send("Emulation.setEmulatedMedia", {
    features: [{ name: "prefers-reduced-transparency", value: "reduce" }],
  });
  // No `emulateMedia` after the protocol call: it would replace the emulated feature list.
  await page.goto("/tab-bar?scheme=light&locale=en&material=glass");
  await expect(
    page.getByRole("heading", { level: 1, name: pageTitle("Tab bar", "en") }),
  ).toBeVisible();
  const bar = mainBar(page);
  await expect(bar).toBeVisible();
  expect(await paintedAlpha(bar, "backgroundColor")).toBe(255);
});

for (const material of MaterialMode)
  for (const scheme of SCHEMES)
    for (const locale of LOCALES)
      test(`axe finds nothing on the tab bar page in ${material}, ${scheme}, ${locale}`, async ({
        page,
      }) => {
        await open(page, scheme, locale, material);
        await expect(page.locator("html")).toHaveAttribute("data-material", material);
        await expectNoAxeFindings(page);
      });
