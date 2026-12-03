/**
 * Stackra file contract:
 * Purpose: the package e2e proof of `KpiGroup`: in a real browser, at 1280, 768 and 390 px, every figure of every band
 *          is whole (its amount on one line, nothing cut, no ellipsis), lies inside its own tile, no two tiles overlap
 *          and the page does not scroll sideways; from `@xl` the bands on the page are one row (their tiles' minimum widths
 *          fit; a band whose tiles do not wraps to fewer to a row, the Band of ADR 0307 decision 18 as amended on
 *          2026-12-03, STA-3119); in English and, under `chromium-ar`, right to left.
 * Boundary: test only; runs in the Playwright runner through `.stackra/playwright.e2e.config.ts`, never under vitest.
 *           The checks measure boxes, so they need the components' stylesheet, and the package e2e harness's page loads
 *           none (STA-3110): every test here is `test.fixme` until it does, so nobody reads this file as a passing
 *           proof. The same checks run in a real browser, against the built components, in the STA-3065 measurements.
 * Runtime: node (Playwright)
 * Governing contract: ADR 0022 (amendment of 2026-11-09: package e2e); ADR 0302; ADR 0307 (decision 18, as amended on
 *          2026-12-03, STA-3119); STA-3065; STA-3110.
 */
// @covers sta-3065:FR-001 sta-3065:FR-002 sta-3065:AC-001 sta-3065:AC-002 sta-3065:P-001 sta-3065:P-002
import { expect, test } from "@stackra/testing/e2e";

/** The band widths under test; from 36rem (576px) a band is one row when its tiles' minimum widths fit. */
const WIDTHS = [1280, 768, 390] as const;
/** The bands on the page: each is named, and holds this many tiles. */
const BANDS = [
  { name: "This month", tiles: 6 },
  { name: "Cards", tiles: 4 },
  { name: "Receivables", tiles: 5 },
] as const;

for (const width of WIDTHS) {
  // STA-3110: the e2e harness page has no stylesheet, so the components' classes lay nothing out; fixme until it has.
  test.fixme(`keeps every figure whole, inside its tile, in every band at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 1200 });
    await page.goto("/kpi-group");
    await expect(page.locator("html")).toHaveAttribute(
      "dir",
      test.info().project.name === "chromium-ar" ? "rtl" : "ltr",
    );

    for (const band of BANDS) {
      const group = page.getByRole("group", { name: band.name });
      await expect(group).toBeVisible();
      const m = await group.evaluate((el) => {
        const row = el.firstElementChild?.firstElementChild;
        const tiles = [...(row?.children ?? [])];
        const boxes = tiles.map((tile) => tile.getBoundingClientRect());
        const tops = new Set(boxes.map((box) => Math.round(box.top)));
        return {
          display: row === null || row === undefined ? "" : getComputedStyle(row).display,
          rows: tops.size,
          pageScrollsSideways:
            document.documentElement.scrollWidth > document.documentElement.clientWidth,
          overlaps: boxes.filter((a, i) =>
            boxes.some(
              (b, j) =>
                j > i &&
                Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 &&
                Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1,
            ),
          ).length,
          figures: tiles.map((tile) => {
            const box = tile.getBoundingClientRect();
            const figure = tile.querySelector(".flex-wrap > span:first-child");
            if (figure === null) return null;
            const characters: { char: string; rect: DOMRect }[] = [];
            const walker = document.createTreeWalker(figure, NodeFilter.SHOW_TEXT);
            for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
              if (node.parentElement?.closest(".sr-only")) continue;
              const text = node.textContent ?? "";
              for (let k = 0; k < text.length; k += 1) {
                const range = document.createRange();
                range.setStart(node, k);
                range.setEnd(node, k + 1);
                const rect = range.getClientRects()[0];
                if (rect !== undefined && rect.width > 0)
                  characters.push({ char: text.charAt(k), rect });
              }
            }
            const text = characters.map((c) => c.char).join("");
            // The amount: the longest run without a space that holds a digit.
            const runs = [...text.matchAll(/\S+/g)].filter((run) => /\d/.test(run[0]));
            const amount = runs.sort((a, b) => b[0].length - a[0].length)[0];
            const amountChars =
              amount === undefined
                ? []
                : characters.slice(amount.index, amount.index + amount[0].length);
            return {
              text,
              amountLines: new Set(amountChars.map((c) => Math.round(c.rect.top / 3))).size,
              scrollWidth: figure.scrollWidth,
              clientWidth: figure.clientWidth,
              textOverflow: getComputedStyle(figure).textOverflow,
              hasTitle: figure.hasAttribute("title"),
              startOutside: Math.max(0, ...characters.map((c) => box.left - c.rect.left)),
              endOutside: Math.max(0, ...characters.map((c) => c.rect.right - box.right)),
            };
          }),
        };
      });

      expect(m.display, `${band.name}: the band is a flex row (is the stylesheet loaded?)`).toBe(
        "flex",
      );
      expect(m.figures, `${band.name}: one figure per tile`).toHaveLength(band.tiles);
      expect(m.pageScrollsSideways, `${band.name}: the page scrolls sideways`).toBe(false);
      expect(m.overlaps, `${band.name}: tiles overlap`).toBe(0);
      // One row from 36rem when the tiles' minimum widths fit (measured: all three bands are one row at the 720px a 768px
      // page leaves them; fewer to a row when they do not is the Band of ADR 0307 as amended on 2026-12-03, STA-3119).
      if (width >= 768) expect(m.rows, `${band.name}: one row`).toBe(1);
      for (const figure of m.figures) {
        expect(figure, "each tile has a figure").not.toBeNull();
        if (figure === null) continue;
        expect(figure.amountLines, `${figure.text}: the amount is split across lines`).toBe(1);
        expect(figure.scrollWidth, `${figure.text} is cut`).toBeLessThanOrEqual(figure.clientWidth);
        expect(figure.textOverflow, `${figure.text} has an ellipsis`).not.toBe("ellipsis");
        expect(figure.hasTitle).toBe(false);
        expect(figure.startOutside, `${figure.text} starts outside its tile`).toBeLessThan(0.5);
        expect(figure.endOutside, `${figure.text} ends outside its tile`).toBeLessThan(0.5);
      }
    }
  });
}
