/**
 * Stackra file contract:
 * Purpose: `renderApiReference(packages)`, every generated page of the API reference keyed by its path under
 *          `src/docs`: the reference pages of every package (`customers/reference/<name>.mdx`, plus
 *          `<name>--<entry>.mdx` for a split package). The package index (`customers/packages.mdx`) is not one of
 *          them: `scripts/package-index/` is its only writer (STA-2847), so the two drift checks never fight over it.
 * Boundary: pure; `write-api-reference.ts` writes or checks what it returns.
 * Runtime: node
 * Governing contract: ADR 0514 (Fumadocs MDX pages); STA-2847 (the package index); STA-2857.
 */
import type { ApiPackage } from "#scripts/api-reference/api-package.type";
import { renderReferencePages } from "#scripts/api-reference/render-reference-pages.function";

/**
 * Every generated reference page.
 *
 * @param packages - every published package with its symbols, sorted by category then name.
 * @returns the pages keyed by their path under `src/docs` (`customers/reference/money.mdx`), in package order; every
 *          key sits in `REFERENCE_DIR`.
 * @example
 * [...renderApiReference(packages).keys()][0]; // "customers/reference/coins.mdx"
 */
export function renderApiReference(packages: readonly ApiPackage[]): Map<string, string> {
  // one entry per page; a split package contributes its main page and one page per entry point
  const pages = new Map<string, string>();
  for (const pkg of packages) {
    for (const page of renderReferencePages(pkg)) pages.set(page.path, page.content);
  }
  return pages;
}
