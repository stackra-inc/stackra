/**
 * Stackra file contract:
 * Purpose: `watchFaults(page, options)`, the production watch's fault rules on one live page (STA-3695, lifted from
 *          Tanel's prod smoke, tanel-hq/agentic #170 and #171): from the moment it is called it records every uncaught
 *          page error, every console error from a first-party source and every first-party response with a 4xx or 5xx
 *          status; `faults()` then adds what the rendered page shows: broken images, horizontal overflow (the page
 *          wider than the viewport) and empty headings (`h1`, `h2`, `h3` with no text). A third party's console
 *          noise or failed request never counts; its broken image does, because the person sees it.
 * Boundary: listens on the page and runs one read-only script in it; changes nothing on the page or the server. The
 *           caller decides what a fault means (the prod spec fails on any; `dedupeFaults` and `fileFaults` alert).
 * Runtime: node
 * Governing contract: ADR 0182 (the e2e tier); ADR 0183 (axe beside it); STA-3695.
 */
import type { Page } from "@playwright/test";

import { isFirstParty } from "#e2e/prod-watch/is-first-party.function";
import type { ProdFault } from "#e2e/prod-watch/prod-fault.type";
import type { WatchFaultsOptions } from "#e2e/prod-watch/watch-faults-options.type";

/** The path of `url`, without its query; the text itself when it does not parse. */
function pathOf(url: string): string {
  try {
    return new URL(url).pathname;
  } catch {
    return url;
  }
}

/** What the page's own script reports: broken image URLs, the page's width past the viewport, and empty headings. */
type Rendered = {
  /** The URLs of the images that finished loading with no pixels. */
  images: string[];
  /** The page's width when it is wider than the viewport, else 0. */
  overflow: number;
  /** The viewport's width. */
  viewport: number;
  /** The tag of each `h1` to `h3` with no text. */
  headings: string[];
};

/**
 * Starts recording the faults of `page`.
 *
 * @param page - the Playwright page, before it navigates.
 * @param options - the first-party hosts.
 * @returns `faults()`, which adds the rendered page's faults to what was recorded and returns them all.
 * @example
 * const watch = watchFaults(page, { firstParty: ["tanel.app"] });
 * await page.goto("/ar/");
 * expect(await watch.faults()).toEqual([]);
 */
export function watchFaults(
  page: Page,
  options: WatchFaultsOptions,
): { readonly faults: () => Promise<ProdFault[]> } {
  const seen: ProdFault[] = [];
  const here = () => pathOf(page.url());
  page.on("pageerror", (error) => {
    seen.push({ kind: "pageerror", path: here(), detail: error.message });
  });
  page.on("console", (message) => {
    if (message.type() !== "error") return;
    // A console error without a source URL comes from the page's own inline code.
    const source = message.location().url || page.url();
    if (!isFirstParty(source, options.firstParty)) return;
    seen.push({ kind: "console", path: here(), detail: message.text() });
  });
  page.on("response", (response) => {
    const status = response.status();
    if (status < 400 || !isFirstParty(response.url(), options.firstParty)) return;
    seen.push({
      kind: "response",
      path: here(),
      detail: `${status} ${response.request().method()} ${response.url()}`,
    });
  });
  return {
    async faults() {
      const rendered = await page.evaluate((): Rendered => {
        const images = [...document.images]
          .filter((image) => image.complete && image.naturalWidth === 0 && image.currentSrc !== "")
          .map((image) => image.currentSrc);
        const width = document.documentElement.scrollWidth;
        const viewport = document.documentElement.clientWidth;
        const headings = [...document.querySelectorAll("h1, h2, h3")]
          .filter((heading) => (heading.textContent ?? "").trim() === "")
          .map((heading) => heading.tagName.toLowerCase());
        return { images, overflow: width > viewport ? width : 0, viewport, headings };
      });
      const path = here();
      return [
        ...seen,
        ...rendered.images.map((src) => ({ kind: "image" as const, path, detail: src })),
        ...(rendered.overflow > 0
          ? [
              {
                kind: "overflow" as const,
                path,
                detail: `${rendered.overflow}px wide in a ${rendered.viewport}px viewport`,
              },
            ]
          : []),
        ...rendered.headings.map((tag) => ({
          kind: "empty-heading" as const,
          path,
          detail: `empty ${tag}`,
        })),
      ];
    },
  };
}
