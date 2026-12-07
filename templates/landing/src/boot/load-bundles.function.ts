/**
 * Stackra file contract:
 * Purpose: `loadBundles(urls, load, record)`, loads each bundle of the startup record in order and hands its
 *          `register` (or default) export a `LandingRegistry`, collecting the page documents, home page sections,
 *          header links and routes it adds. A bundle that fails to load or register is reported and skipped, so one
 *          broken bundle never blanks the site, and what it added before it failed is dropped with it.
 * Boundary: imports through `load` (the browser's `import()`), whose bare specifiers the page's import map resolves.
 *           Paths are normalised (`pathKey`), so `about`, `/about` and `/about/` name one page.
 * Runtime: browser
 * Governing contract: ADR 0436 (decision 4, amendment of 2026-12-08); ADR 0440 (decision 4); ADR 0437 (decision 2.5).
 */
import type { RouteObject } from "react-router";

import { pathKey } from "#src/functions/path-key.function";
import type { LandingLink } from "#src/types/landing-link.type";
import type { LandingRegistry } from "#src/types/landing-registry.type";
import type { LandingSection } from "#src/types/landing-section.type";
import type { LoadedBundles } from "#src/types/loaded-bundles.type";
import type { StartupRecord } from "#src/types/startup-record.type";

/**
 * Loads the bundles.
 *
 * @param urls - the bundle entry URLs, in order.
 * @param load - the importer, the browser's `import()`.
 * @param record - the startup record every bundle reads.
 * @example
 * const { pages, sections, nav, routes } = await loadBundles(record.bundles, (url) => import(url), record);
 */
export async function loadBundles(
  urls: readonly string[],
  load: (url: string) => Promise<{ readonly register?: unknown; readonly default?: unknown }>,
  record: StartupRecord,
): Promise<LoadedBundles> {
  const pages: Record<string, unknown> = {};
  const sections: LandingSection[] = [];
  const nav: LandingLink[] = [];
  const routes: RouteObject[] = [];
  const failed: { url: string; error: unknown }[] = [];
  for (const url of urls) {
    try {
      const module = await load(url);
      // A named `register` (one export named from the file, v3.1 R2) or the default export.
      const register = module.register ?? module.default;
      if (typeof register !== "function")
        throw new Error("The bundle has no default register function");
      // Kept apart until the bundle finishes, so a bundle that throws half way adds nothing.
      const added = {
        pages: {} as Record<string, unknown>,
        sections: [] as LandingSection[],
        nav: [] as LandingLink[],
        routes: [] as RouteObject[],
      };
      const site: LandingRegistry = {
        record,
        page: (path, document) => void (added.pages[pathKey(path)] = document),
        section: (...more) => void added.sections.push(...more),
        nav: (...more) => void added.nav.push(...more),
        route: (...more) => void added.routes.push(...more),
      };
      await (register as (site: LandingRegistry) => unknown)(site);
      Object.assign(pages, added.pages);
      sections.push(...added.sections);
      nav.push(...added.nav);
      routes.push(...added.routes);
    } catch (error) {
      failed.push({ url, error });
    }
  }
  return { pages, sections, nav, routes, failed };
}
