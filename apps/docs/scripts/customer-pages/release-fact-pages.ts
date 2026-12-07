/**
 * Stackra file contract:
 * Purpose: `releaseFactPages`, the pages the release-facts check covers: every customer page
 *          (`src/docs/customers/*.mdx`). The release runbook left the site for `docs/internal` (launch checklist A29),
 *          so it is no longer a published page this check covers.
 * Boundary: lists files; reads none.
 * Runtime: node
 * Governing contract: ADR 0013; STA-1575; STA-2847; launch checklist item A29.
 */
import { readdirSync } from "node:fs";
import { join } from "node:path";

import { DOCS_PAGES } from "#scripts/customer-pages/docs-pages";

/**
 * The covered pages.
 *
 * @param root - the pages folder; defaults to `src/docs`.
 * @returns paths relative to `root`, sorted.
 * @example
 * releaseFactPages(); // ["customers/changelog.mdx", …, "customers/support.mdx"]
 */
export function releaseFactPages(root: string = DOCS_PAGES): string[] {
  const customers = readdirSync(join(root, "customers"))
    .filter((file) => file.endsWith(".mdx"))
    .map((file) => `customers/${file}`);
  return customers.toSorted();
}
