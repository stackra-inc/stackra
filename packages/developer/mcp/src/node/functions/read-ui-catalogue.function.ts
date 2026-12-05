/**
 * Stackra file contract:
 * Purpose: `readUiCatalogue(dir)`, the index rows of the shipped @stackra/ui catalogue that `ui_search` ranks and
 *          `ui_describe` looks names up in (STA-3297).
 * Boundary: reads `index.json` in the catalogue folder only.
 * Runtime: node
 * Governing contract: STA-3297 (ask 4); ADR 0521 decision 11.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import type { UiCatalogueRow } from "#core/types/ui-catalogue-row.type";

/**
 * The index rows of the catalogue in `dir`.
 *
 * @param dir - the catalogue folder (`locateUiCatalogue`).
 * @returns the component rows, in catalogue order.
 * @throws SyntaxError when `index.json` is not JSON.
 */
export function readUiCatalogue(dir: string): readonly UiCatalogueRow[] {
  const index = JSON.parse(readFileSync(join(dir, "index.json"), "utf8")) as {
    readonly components?: readonly UiCatalogueRow[];
  };
  return index.components ?? [];
}
