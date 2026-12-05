/**
 * Stackra file contract:
 * Purpose: `findUiComponent(rows, name)`, the catalogue row `ui_describe` opens (STA-3297): by registry key
 *          (`free/button`), slug (`button`), export (`Button`, any case) or part (`Dropdown.Item` opens Dropdown).
 * Boundary: pure over the index rows; no I/O.
 * Runtime: isomorphic
 * Governing contract: STA-3297 (ask 4: `ui_describe`).
 */
import type { UiCatalogueRow } from "#core/types/ui-catalogue-row.type";

/**
 * The row `name` names, or undefined.
 *
 * @param rows - the index rows.
 * @param name - a key, slug, export name or part name.
 * @returns the first row that matches, trying the exact forms before the case-insensitive ones.
 * @example
 * findUiComponent(index.components, "dropdown.item")?.slug; // "dropdown"
 */
export function findUiComponent(
  rows: readonly UiCatalogueRow[],
  name: string,
): UiCatalogueRow | undefined {
  const wanted = name.trim();
  const lower = wanted.toLowerCase();
  return (
    rows.find((row) => row.key === wanted || row.slug === wanted || row.name === wanted) ??
    rows.find((row) => row.name.toLowerCase() === lower || row.key.endsWith(`/${lower}`)) ??
    rows.find((row) => row.parts.includes(wanted)) ??
    rows.find((row) => row.parts.some((part) => part.toLowerCase() === lower))
  );
}
