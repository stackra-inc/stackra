/**
 * Stackra file contract:
 * Purpose: `rowOrderOf()`, the ids of a list's rows in the order the list shows them: as searched, filtered and
 *          sorted, and gathered under their group headings when the rows are grouped (groups in the order they first
 *          appear, as the table draws them).
 * Boundary: pure; group headings and total rows are never in it, only the records.
 * Runtime: isomorphic
 * Governing contract: STA-3146 (owner plan "Tanel UI: components and patterns", S5, 2026-12-08: the table publishes its
 *          row order so a record pager can step through it); ADR 0505 (one data family).
 */
import type { CollectionItem } from "#contracts/types/collection-item.type";
import { groupItemsBy } from "#core/functions/group-items-by.function";

/**
 * The row order.
 *
 * @param rows - the rows that match, in their sorted order
 * @param groupBy - the column the rows are grouped by, or null
 * @returns the ids, in the order they are shown
 * @example
 * rowOrderOf([{ id: "a" }, { id: "b" }], null); // ["a", "b"]
 */
export function rowOrderOf<TItem extends CollectionItem>(
  rows: readonly TItem[],
  groupBy: string | null,
): readonly string[] {
  if (groupBy === null) return rows.map((row) => row.id);
  return groupItemsBy(rows, groupBy).flatMap((group) => group.items.map((row) => row.id));
}
