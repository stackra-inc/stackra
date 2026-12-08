/**
 * Stackra file contract:
 * Purpose: `pagerPositionOf(ids, id)`, where a record sits in the ids a list shows now, or null when the list does
 *          not show it (filtered out, on no list at all, or no record open), so the record pager hides.
 * Boundary: pure; it reads the order as given and never sorts or filters it.
 * Runtime: isomorphic
 * Governing contract: STA-3747 (plan S4, owner approval 2026-12-08: the pager hides for a record outside the view).
 */
import type { PagerPosition } from "#core/types/pager-position.type";

/**
 * The record's place in `ids`.
 *
 * @param ids - the ids the list shows now, in order; undefined when no list published one.
 * @param id - the record the drawer shows.
 * @returns its place from 1, the total and its neighbours, or null when `ids` does not hold it.
 * @example
 * pagerPositionOf(["a", "b", "c"], "b"); // { index: 2, total: 3, previousId: "a", nextId: "c" }
 * pagerPositionOf(["a", "b"], "z"); // null
 */
export function pagerPositionOf(
  ids: readonly string[] | undefined,
  id: string | null | undefined,
): PagerPosition | null {
  if (ids === undefined || id === null || id === undefined) return null;
  const at = ids.indexOf(id);
  if (at < 0) return null;
  return { index: at + 1, total: ids.length, previousId: ids[at - 1], nextId: ids[at + 1] };
}
