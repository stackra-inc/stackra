/**
 * Stackra file contract:
 * Purpose: `isSameSort()`, whether two sorts are the same keys in the same order and directions.
 * Boundary: pure.
 * Runtime: isomorphic
 * Governing contract: ADR 0505 (one data family); STA-3146 (owner plan "Tanel UI: components and patterns", S5,
 *          2026-12-08).
 */
import type { SortDescriptor } from "#contracts/types/sort-descriptor.type";

/**
 * True when `a` and `b` sort the same way.
 *
 * @param a - one sort, most significant key first
 * @param b - the other
 * @returns whether they hold the same keys, in the same order and directions
 * @example
 * isSameSort([{ column: "name", direction: "ascending" }], []); // false
 */
export function isSameSort(a: readonly SortDescriptor[], b: readonly SortDescriptor[]): boolean {
  return (
    a.length === b.length &&
    a.every(
      (key, index) => key.column === b[index]?.column && key.direction === b[index]?.direction,
    )
  );
}
