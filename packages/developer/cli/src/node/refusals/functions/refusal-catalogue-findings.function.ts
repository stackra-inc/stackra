/**
 * Stackra file contract:
 * Purpose: `refusalCatalogueFindings(root)`, the refusal catalogue drift check of `stackra validate --repository` and
 *          `stackra refusals --check`: one finding per generated file (`refusals.json` in the gen package, the docs
 *          page) that is missing or whose text differs from what `stackra refusals` writes now from gen's
 *          `REFUSAL_CATALOGUE`.
 * Boundary: reads the two committed files; writes nothing. A repository without the gen package (any product
 *           repository) has nothing to check and gets no finding. The comparison is byte for byte: the generator
 *           already writes the shape oxfmt keeps, so a hand edit or a stale file is always caught.
 * Runtime: node
 * Governing contract: ADR 0282 (decision 3); STA-3294 question 8 (the published refusal catalogue).
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { REFUSAL_OUTPUTS } from "#node/refusals/constants/refusal-outputs.constant";
import { refusalOutputs } from "#node/refusals/functions/refusal-outputs.function";
import type { DirFinding } from "#node/types/dir-finding.type";

/**
 * The drift findings of the refusal catalogue in the workspace at `root`.
 *
 * @param root - the workspace root.
 * @returns one finding per generated file that is missing or out of date; `[]` when both are current.
 * @example
 * refusalCatalogueFindings(root); // [] when refusals.json and the docs page match the catalogue
 */
export function refusalCatalogueFindings(root: string): DirFinding[] {
  if (!existsSync(join(root, REFUSAL_OUTPUTS.gen, "package.json"))) return [];
  const findings: DirFinding[] = [];
  for (const { path, text } of refusalOutputs()) {
    const file = join(root, path);
    const committed = existsSync(file) ? readFileSync(file, "utf8") : undefined;
    if (committed === text) continue;
    findings.push({
      dir: path,
      text: `${committed === undefined ? "is missing" : "is out of date with gen's REFUSAL_CATALOGUE"}: run \`${REFUSAL_OUTPUTS.command}\` and commit it`,
    });
  }
  return findings;
}
