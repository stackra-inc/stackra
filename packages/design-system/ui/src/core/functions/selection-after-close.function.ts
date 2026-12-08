/**
 * Stackra file contract:
 * Purpose: `selectionAfterClose(items, closedId, selectedKeys)`, the selection once a tab leaves a strip (closed, or
 *          moved to another host): unchanged while the selected tab stays; else the tab after the one that left, or
 *          the one before it when it was last. The same neighbour React Aria moves the focus to, so focus and
 *          selection land together.
 * Boundary: pure; a list of one id in and out, as `EditorTabs`' `selectedKeys`; empty once no tab is left.
 * Runtime: isomorphic
 * Governing contract: ADR 0313 (the selection as a list of ids); STA-3811.
 */
import type { CollectionItem } from "#contracts/types/collection-item.type";

/**
 * The selection after the tab `closedId` leaves `items`.
 *
 * @example
 * selectionAfterClose(tabs, "b", ["b"]); // ["c"], the tab after it, or ["a"] when "b" was last
 */
export function selectionAfterClose(
  items: readonly CollectionItem[],
  closedId: string,
  selectedKeys: readonly string[],
): readonly string[] {
  const rest = items.filter((item) => item.id !== closedId);
  const kept = selectedKeys.filter((key) => rest.some((item) => item.id === key));
  if (kept.length > 0) return kept;
  const at = Math.max(
    0,
    items.findIndex((item) => item.id === closedId),
  );
  const next = rest[Math.min(at, rest.length - 1)];
  return next ? [next.id] : [];
}
