/**
 * Stackra file contract:
 * Purpose: `loadBundles(urls, load, context)`, loads each bundle of the startup record in order and hands its
 *          `register` (or default) export a `ShellRegistry`, collecting the routes, the navigation links and the
 *          sign-in page it adds. A bundle that fails to load or register is reported and skipped, so one broken bundle
 *          never blanks the shell, and what it added before it failed is dropped with it.
 * Boundary: imports through `load` (the browser's `import()`), whose bare specifiers the page's import map resolves.
 * Runtime: browser
 * Governing contract: ADR 0436 (decision 4, and the amendment of 2026-12-04, decisions 3 and 7); ADR 0437
 *                     (decision 2.5).
 */
import type { ReactNode } from "react";
import type { RouteObject } from "react-router";

import type { LoadedBundles } from "#src/types/loaded-bundles.type";
import type { NavEntry } from "#src/types/nav-entry.type";
import type { ShellRegistry } from "#src/types/shell-registry.type";

/**
 * Loads the bundles.
 *
 * @param urls - the bundle entry URLs, in order.
 * @param load - the importer, the browser's `import()`.
 * @param context - the startup record and session every bundle reads.
 * @example
 * const { routes, nav } = await loadBundles(record.bundles, (url) => import(url), { record, session });
 */
export async function loadBundles(
  urls: readonly string[],
  load: (url: string) => Promise<{ readonly register?: unknown; readonly default?: unknown }>,
  context: Pick<ShellRegistry, "record" | "session">,
): Promise<LoadedBundles> {
  const routes: RouteObject[] = [];
  const nav: NavEntry[] = [];
  let signIn: ReactNode | undefined;
  const failed: { url: string; error: unknown }[] = [];
  for (const url of urls) {
    try {
      const module = await load(url);
      // A named `register` (one export named from the file, v3.1 R2) or the default export.
      const register = module.register ?? module.default;
      if (typeof register !== "function")
        throw new Error("The bundle has no default register function");
      // Kept apart until the bundle finishes, so a bundle that throws half way adds nothing.
      const added: RouteObject[] = [];
      const links: NavEntry[] = [];
      let page: { readonly value: ReactNode } | undefined;
      const shell: ShellRegistry = {
        record: context.record,
        session: context.session,
        route: (...more) => void added.push(...more),
        nav: (...more) => void links.push(...more),
        signIn: (value) => void (page = { value }),
      };
      await (register as (shell: ShellRegistry) => unknown)(shell);
      routes.push(...added);
      nav.push(...links);
      if (page !== undefined) signIn = page.value;
    } catch (error) {
      failed.push({ url, error });
    }
  }
  return { routes, nav, signIn, failed };
}
