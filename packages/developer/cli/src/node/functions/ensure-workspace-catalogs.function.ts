/**
 * Stackra file contract:
 * Purpose: `ensureWorkspaceCatalogs({ root, dependencies, dryRun })`, the `pnpm-workspace.yaml` of an existing workspace
 *          given every `catalog:` entry a new member or a new feature names that its catalogs lack
 *          (`addCatalogEntries`), so the `pnpm install` the next step names resolves them instead of failing with
 *          `ERR_PNPM_CATALOG_ENTRY_NOT_FOUND_FOR_SPEC` (R2 of the 0.34.0 CLI test matrix, STA-3472: `stackra new service
 *          --data` and the `module`, `model` and `migration` scaffolds name the three PGlite test peers, which no
 *          starter catalog held).
 * Boundary: reads and writes `<root>/pnpm-workspace.yaml` only, and only when an entry is added; writes nothing under
 *           `dryRun` (the result still says what a real run adds). A folder with no `pnpm-workspace.yaml` is left
 *           alone: `stackra new` writes a fresh one there (`workspaceTemplate`).
 * Runtime: node
 * Governing contract: ADR 0500 (decision 4); versions policy (catalogs, exact pins); STA-3462; STA-3472.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { addCatalogEntries } from "#node/functions/add-catalog-entries.function";
import { cliVersion } from "#node/functions/cli-version.function";
import type { CatalogEntriesResult } from "#node/types/catalog-entries-result.type";

/**
 * Adds the missing catalog entries of `dependencies` to the workspace at `root`.
 *
 * @param options - the workspace root, the dependencies (name to specifier) and whether this is a dry run.
 * @returns what was added (or would be, in a dry run) and what has no known version; both empty with no workspace file.
 * @example
 * ensureWorkspaceCatalogs({ root, dependencies: { "@electric-sql/pglite": "catalog:" } }).added;
 * // ["@electric-sql/pglite@0.5.15 (catalog default)"]
 */
export function ensureWorkspaceCatalogs(options: {
  readonly root: string;
  readonly dependencies: Readonly<Record<string, string>>;
  readonly dryRun?: boolean;
}): Omit<CatalogEntriesResult, "content"> {
  const file = join(options.root, "pnpm-workspace.yaml");
  if (!existsSync(file)) return { added: [], unknown: [] };
  const source = readFileSync(file, "utf8");
  const result = addCatalogEntries(source, options.dependencies, cliVersion());
  if (result.added.length > 0 && options.dryRun !== true) writeFileSync(file, result.content);
  return { added: result.added, unknown: result.unknown };
}
