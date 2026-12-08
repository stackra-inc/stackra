/**
 * Stackra file contract:
 * Purpose: `useRowOrderChange()`, a list telling the app the order of the rows it shows now: every row the query
 *          matches (all pages, not only the one drawn), searched, filtered and sorted, and gathered under their group
 *          headings when grouped. It calls the listener once on open and again only when that order really changes.
 * Boundary: plain React over a `useCollection` engine; it holds no data. In server mode the order is the rows loaded,
 *           because the rows of other pages are the server's. A record pager reads the order through the app.
 * Runtime: isomorphic
 * Governing contract: STA-3146 (owner plan "Tanel UI: components and patterns", S5, 2026-12-08: the table publishes its
 *          current row order, so a record pager can step through it); ADR 0505 (one data family).
 */
import { useEffect, useEffectEvent, useMemo, useRef } from "react";

import type { CollectionController } from "#contracts/types/collection-controller.type";
import type { CollectionItem } from "#contracts/types/collection-item.type";
import { rowOrderOf } from "#core/functions/row-order-of.function";

/** True when `a` and `b` are the same ids in the same order. */
const isSameOrder = (a: readonly string[], b: readonly string[]): boolean =>
  a.length === b.length && a.every((id, index) => id === b[index]);

/**
 * Tells `onRowOrderChange` the order of the rows a list shows.
 *
 * @param collection - the list's engine
 * @param onRowOrderChange - called with the ids in order; left out, nothing is told
 * @example
 * useRowOrderChange(collection, (ids) => setOrder(ids));
 */
export function useRowOrderChange<TItem extends CollectionItem = CollectionItem>(
  collection: CollectionController<TItem>,
  onRowOrderChange: ((ids: readonly string[]) => void) | undefined,
): void {
  const { matchedRows } = collection;
  const { groupBy } = collection.state;
  const ids = useMemo(() => rowOrderOf(matchedRows, groupBy), [matchedRows, groupBy]);
  const told = useRef<readonly string[] | null>(null);
  const isListening = onRowOrderChange !== undefined;
  // The listener of the latest render: a new function from the app is used, never a reason to tell again.
  const tell = useEffectEvent((order: readonly string[]) => onRowOrderChange?.(order));

  useEffect(() => {
    if (!isListening) {
      told.current = null;
      return;
    }
    // The engine makes a new array for every state change (a selection, a column width): tell only a new order.
    if (told.current !== null && isSameOrder(told.current, ids)) return;
    told.current = ids;
    tell(ids);
  }, [ids, isListening]);
}
