/**
 * Stackra file contract:
 * Purpose: the route-drawer route's own end-to-end checks and rendered frames. A link opens the drawer, the next step
 *          writes `?step=2` into the address, a reload opens it at step 2 and Back closes it. Escape, ⌘[ (Control+[
 *          here) and Close ask inside the drawer before they drop an edit, and focus goes back to what opened it. The
 *          frames, each attached to the report as a screenshot: the side drawer docks to the inline end at its size
 *          (the right in English, the left in Arabic) in light and dark; below 900 px it is a bottom sheet; below
 *          640 px a form fills the screen; the scrim is the page colour at 55 % and solid under reduced transparency.
 * Boundary: the production build under `vite preview`; Chromium only. Reduced transparency is emulated through the
 *           DevTools protocol, which Playwright's `emulateMedia` does not cover. Every route's axe pass is the
 *           playground suite's, so it is not repeated here.
 * Runtime: node
 * Governing contract: STA-3051 (a test opens a drawer from a link, reloads it at `?step=2` and closes it with Back;
 *          phone widths, Arabic, reduced transparency, and light and dark checked in rendered frames); ADR 0302
 *          (decision 5); ADR 0022 (test placement).
 */
import { expect, test, type Locator, type Page, type TestInfo } from "@playwright/test";

import { example } from "../support/example.function";
import { pageTitle } from "../support/page-title.function";

const SCHEMES = ["light", "dark"] as const;
const LOCALES = ["en", "ar"] as const;

/** The demos speak the page's locale: the Arabic of each English word a test in right-to-left reads. */
const ARABIC: Readonly<Record<string, string>> = {
  "Open invoice INV-1042": "افتح الفاتورة INV-1042",
  "Invoice INV-1042": "الفاتورة INV-1042",
};
const say = (locale: string, english: string): string =>
  locale === "ar" ? (ARABIC[english] ?? english) : english;

/** Opens the route-drawer page in a scheme and locale and waits for its title. */
const open = async (page: Page, scheme: string, locale: string): Promise<void> => {
  await page.emulateMedia({ colorScheme: scheme as "light" | "dark", reducedMotion: "reduce" });
  await page.goto(`/route-drawer?scheme=${scheme}&locale=${locale}`);
  await expect(
    page.getByRole("heading", { level: 1, name: pageTitle("Route drawer", locale) }),
  ).toBeVisible();
};

/** The panel's frame HeroUI draws around the open drawer, which carries the edge it opens from. */
const frameOf = (page: Page): Locator =>
  page.locator('[data-slot="sheet-content"]', { has: page.getByRole("dialog") });

/** The backdrop layer behind the open drawer, which carries the scrim. */
const scrimOf = (page: Page): Locator =>
  page.locator('[data-slot="sheet-overlay"]', { has: page.getByRole("dialog") });

/** The alpha (0 to 255) of an element's background colour, read through a canvas so any colour syntax works. */
const alphaOf = (locator: Locator): Promise<number> =>
  locator.evaluate((element) => {
    const canvas = document.createElement("canvas");
    canvas.width = 1;
    canvas.height = 1;
    const context = canvas.getContext("2d");
    if (context === null) return -1;
    context.fillStyle = getComputedStyle(element).backgroundColor;
    context.fillRect(0, 0, 1, 1);
    return context.getImageData(0, 0, 1, 1).data[3] ?? -1;
  });

/** The box of `locator`, which must be drawn. */
const boxOf = async (locator: Locator) => {
  const box = await locator.boundingBox();
  if (box === null) throw new Error("the element has no box");
  return box;
};

/** Attaches the page as it looks now to the report, as one rendered frame. */
const frame = async (page: Page, info: TestInfo, name: string): Promise<void> => {
  await info.attach(name, { body: await page.screenshot(), contentType: "image/png" });
};

/** Opens the basic (usage) drawer and waits for it. */
const openInvoice = async (page: Page, locale: string): Promise<Locator> => {
  await example(page, "usage")
    .getByRole("button", { name: say(locale, "Open invoice INV-1042") })
    .click();
  const dialog = page.getByRole("dialog", { name: say(locale, "Invoice INV-1042") });
  await expect(dialog).toBeVisible();
  return dialog;
};

test("a link opens the drawer, a reload keeps its step and Back closes it", async ({ page }) => {
  await open(page, "light", "en");
  await example(page, "route").getByRole("link", { name: "Open invoice INV-1042" }).click();
  const dialog = page.getByRole("dialog", { name: "Invoice INV-1042" });
  await expect(dialog).toBeVisible();
  await expect(page).toHaveURL(/[?&]invoice=INV-1042/u);
  await expect(dialog.getByText("Step 1 of 3")).toBeVisible();

  await dialog.getByRole("button", { name: "Next" }).click();
  await expect(page).toHaveURL(/[?&]step=2/u);
  await expect(dialog.getByText("Step 2 of 3")).toBeVisible();

  await page.reload();
  const reloaded = page.getByRole("dialog", { name: "Invoice INV-1042" });
  await expect(reloaded).toBeVisible();
  await expect(reloaded.getByText("Step 2 of 3")).toBeVisible();

  await page.goBack();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page).not.toHaveURL(/[?&]invoice=/u);
});

test("Escape, Control+[ and Close ask inside the drawer before they drop an edit", async ({
  page,
}) => {
  await open(page, "light", "en");
  const opener = example(page, "unsaved").getByRole("button", { name: "Edit the note" });
  await opener.click();
  const dialog = page.getByRole("dialog", { name: "Edit note" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("textbox", { name: "Note" }).fill("Paid by card");

  await page.keyboard.press("Escape");
  const question = dialog.getByRole("alertdialog", { name: "Discard unsaved changes?" });
  await expect(question).toBeVisible();
  await expect(question.getByRole("button", { name: "Keep editing" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(question).toHaveCount(0);
  await expect(dialog).toBeVisible();

  await page.keyboard.press("ControlOrMeta+BracketLeft");
  await expect(question).toBeVisible();
  await question.getByRole("button", { name: "Keep editing" }).click();

  await dialog.getByRole("button", { name: "Close" }).click();
  await question.getByRole("button", { name: "Discard" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(opener).toBeFocused();
});

for (const scheme of SCHEMES)
  for (const locale of LOCALES)
    test(`frame: the side drawer docks to the inline end in ${scheme}, ${locale}`, async ({
      page,
    }, info) => {
      await page.setViewportSize({ width: 1280, height: 800 });
      await open(page, scheme, locale);
      await openInvoice(page, locale);
      const drawer = frameOf(page);
      await expect(drawer).toHaveAttribute("data-placement", locale === "ar" ? "left" : "right");
      // The standard width (640), floating 8 px clear of the edge it opens from (once its entry has settled).
      await expect.poll(async () => Math.round((await boxOf(drawer)).width)).toBe(640);
      await expect
        .poll(async () => {
          const box = await boxOf(drawer);
          return Math.round(locale === "ar" ? box.x : box.x + box.width);
        })
        .toBe(locale === "ar" ? 8 : 1272);
      await frame(page, info, `side-${scheme}-${locale}`);
    });

test("frame: below 900 px the drawer is a bottom sheet", async ({ page }, info) => {
  await page.setViewportSize({ width: 800, height: 900 });
  await open(page, "light", "en");
  await openInvoice(page, "en");
  await expect(frameOf(page)).toHaveAttribute("data-placement", "bottom");
  await expect(page.getByRole("separator", { name: "Resize drawer" })).toHaveCount(0);
  await frame(page, info, "sheet-800");
});

for (const locale of LOCALES)
  test(`frame: below 640 px a form fills the screen, ${locale}`, async ({ page }, info) => {
    await page.setViewportSize({ width: 600, height: 900 });
    await open(page, "light", locale);
    await example(page, "route")
      .getByRole("link", { name: say(locale, "Open invoice INV-1042") })
      .click();
    await expect(page.getByRole("dialog", { name: say(locale, "Invoice INV-1042") })).toBeVisible();
    const drawer = frameOf(page);
    await expect(drawer).toHaveAttribute("data-placement", "bottom");
    await expect.poll(async () => (await boxOf(drawer)).height).toBeGreaterThanOrEqual(898);
    await frame(page, info, `phone-form-600-${locale}`);
  });

test("frame: the scrim is the page colour at 55 %, solid under reduced transparency", async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await open(page, "dark", "en");
  await openInvoice(page, "en");
  const scrim = scrimOf(page);
  await expect.poll(() => alphaOf(scrim)).toBeGreaterThan(120);
  await expect.poll(() => alphaOf(scrim)).toBeLessThan(160);
  await frame(page, info, "scrim");

  const session = await page.context().newCDPSession(page);
  await session.send("Emulation.setEmulatedMedia", {
    features: [{ name: "prefers-reduced-transparency", value: "reduce" }],
  });
  await expect.poll(() => alphaOf(scrim)).toBe(255);
  await frame(page, info, "scrim-reduced-transparency");
});
