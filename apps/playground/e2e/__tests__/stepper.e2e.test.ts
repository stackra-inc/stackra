/**
 * Stackra file contract:
 * Purpose: the stepper route's phone-width checks (STA-3709): at 360 and 390 px, in English and in Arabic, the labels
 *          of every horizontal stepper on the page (the usage, right-to-left and six-step phone examples) stay inside
 *          their own steps, leave a gap between neighbours and never make the row scroll sideways.
 * Boundary: the production build under `vite preview`; Chromium only. Boxes are read from the painted text (a range
 *           over each label's own text), so a clamped label is measured by what shows; the screen-reader-only status
 *           words are skipped.
 * Runtime: node
 * Governing contract: ADR 0302 (decision 5); ADR 0060 (right-to-left); ADR 0182 (test tiers); ADR 0022 (test
 *          placement); STA-3709.
 */
import { expect, test } from "@playwright/test";
import { example } from "../support/example.function";
import { pageTitle } from "../support/page-title.function";

/** The phone widths under test. */
const WIDTHS = [360, 390] as const;
/** The examples holding a horizontal stepper. */
const EXAMPLES = ["usage", "rtl", "phone"] as const;
/** The smallest gap, in px, between two neighbouring labels' painted text. */
const MIN_GAP = 4;

for (const width of WIDTHS)
  for (const { locale, dir } of [
    { locale: "en", dir: "ltr" },
    { locale: "ar", dir: "rtl" },
  ] as const)
    test(`stepper labels keep apart inside their steps at ${width}px, ${dir}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto(`/stepper?locale=${locale}`);
      await expect(page.locator("html")).toHaveAttribute("dir", dir);
      await expect(
        page.getByRole("heading", { level: 1, name: pageTitle("Stepper", locale) }),
      ).toBeVisible();

      for (const id of EXAMPLES) {
        const list = example(page, id).locator('ol[data-slot="stepper"]').first();
        await list.scrollIntoViewIfNeeded();
        await expect(list).toBeVisible();
        const m = await list.evaluate((ol) => {
          const steps = [...ol.children].map((li) => {
            const box = li.getBoundingClientRect();
            // The name is the first span of the text column (the marker is the column's previous sibling).
            const name = li.querySelector(":scope > * > span:nth-child(2) > span:first-child");
            // The union of the painted boxes of the name's own text, without the screen-reader-only words. It is
            // written out here, not as a helper, because Playwright sends this callback to the page on its own.
            let left = Infinity;
            let right = -Infinity;
            const walker = document.createTreeWalker(name ?? li, NodeFilter.SHOW_TEXT);
            for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
              if (name === null || node.parentElement?.closest(".sr-only")) continue;
              const range = document.createRange();
              range.selectNodeContents(node);
              for (const rect of range.getClientRects()) {
                if (rect.width === 0) continue;
                left = Math.min(left, rect.left);
                right = Math.max(right, rect.right);
              }
            }
            return {
              text: name?.textContent ?? "",
              step: { left: box.left, right: box.right },
              label: { left, right },
            };
          });
          // Neighbours in visual order, left to right, whatever the direction.
          const visual = [...steps].sort((a, b) => a.step.left - b.step.left);
          return {
            scrollsSideways: ol.scrollWidth > ol.clientWidth + 1,
            steps,
            gaps: visual.slice(1).map((next, i) => ({
              pair: `${visual[i]?.text} | ${next.text}`,
              gap: next.label.left - (visual[i]?.label.right ?? 0),
            })),
          };
        });

        expect(m.scrollsSideways, `${id}: the steps scroll sideways`).toBe(false);
        for (const { text, step, label } of m.steps) {
          expect(label.left, `${id}: "${text}" starts outside its step`).toBeGreaterThan(
            step.left - 0.5,
          );
          expect(label.right, `${id}: "${text}" ends outside its step`).toBeLessThan(
            step.right + 0.5,
          );
        }
        for (const { pair, gap } of m.gaps)
          expect(gap, `${id}: ${pair} touch`).toBeGreaterThanOrEqual(MIN_GAP);
      }
    });
