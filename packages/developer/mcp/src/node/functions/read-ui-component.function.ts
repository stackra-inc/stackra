/**
 * Stackra file contract:
 * Purpose: `readUiComponent(dir, row, platform?)`, one component's record of the shipped @stackra/ui catalogue
 *          (`components/<slug>.json`) for `ui_describe` (STA-3297), its API narrowed to a platform when one is asked.
 * Boundary: reads one JSON file inside the catalogue folder; the row's path is checked to stay inside it.
 * Runtime: node
 * Governing contract: STA-3297 (ask 4); ADR 0521 decision 11.
 */
import { readFileSync } from "node:fs";
import { relative, resolve } from "node:path";

import type { UiCatalogueRow } from "#core/types/ui-catalogue-row.type";

/**
 * One component's record, its `api` narrowed to `platform` when given.
 *
 * @param dir - the catalogue folder.
 * @param row - the component's index row.
 * @param platform - `react` or `native`, to keep one platform's API.
 * @returns the parsed record.
 * @throws Error when the row's file would leave the catalogue folder.
 */
export function readUiComponent(
  dir: string,
  row: UiCatalogueRow,
  platform?: "react" | "native",
): Readonly<Record<string, unknown>> {
  const file = resolve(dir, row.file);
  if (relative(resolve(dir), file).startsWith(".."))
    throw new Error(`${row.file} is outside the catalogue`);
  const record = JSON.parse(readFileSync(file, "utf8")) as Record<string, unknown>;
  if (!platform) return record;
  const api = (record.api ?? {}) as Record<string, unknown>;
  return { ...record, api: platform in api ? { [platform]: api[platform] } : {} };
}
