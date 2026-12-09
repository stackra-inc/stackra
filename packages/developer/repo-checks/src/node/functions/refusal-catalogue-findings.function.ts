/**
 * Stackra file contract:
 * Purpose: `refusalCatalogueFindings(context)`, the `refusal-catalogue` rule of `pnpm validate`: `checkRefusalCatalogue`
 *          over the repository's files.
 * Boundary: reads the package sources that mention `Refusal` and the error-code page; returns findings, never prints.
 * Runtime: node
 * Governing contract: ADR 0232 (enforcement amendment of 2026-12-09); STA-3950.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { checkRefusalCatalogue } from "#node/functions/check-refusal-catalogue.function";
import type { RawFinding } from "#node/types/raw-finding.type";
import type { RepoContext } from "#node/types/repo-context.type";

/**
 * The refusal catalogue findings of the repository.
 *
 * @param context - the root and its file list.
 * @example
 * refusalCatalogueFindings(readRepoContext(root));
 */
export function refusalCatalogueFindings(context: RepoContext): RawFinding[] {
  const { root, files } = context;
  return checkRefusalCatalogue(files, (path) => readFileSync(join(root, path), "utf8")).map(
    (text) => ({ rule: "refusal-catalogue", dir: "", text }),
  );
}
