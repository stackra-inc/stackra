/**
 * Stackra file contract:
 * Purpose: `usePublishListOrder(key, ids)`, how a list built without DataTable publishes the order of the records it
 *          shows now, for as long as it is on screen, so a record pager opened from it steps through the same records.
 * Boundary: internal, in the shared React layer (web and native); publishes from an effect whenever `ids` changes
 *           (a repeat of the same order wakes no reader) and withdraws when the list leaves. The caller passes every
 *           record the list shows across its pages, after search, filters and sort, not only the page on screen.
 * Runtime: isomorphic
 * Governing contract: ADR 0004 §1 (the shared React layer); STA-3747 (plan S4, owner approval 2026-12-08).
 */
import { useEffect } from "react";

import { useListOrderPublisher } from "#react/hooks/use-list-order-publisher";

/**
 * Publishes `ids` under `key` while the caller is mounted.
 *
 * @param key - the list's key, the `list` its record pager names; undefined publishes nothing.
 * @param ids - the ids the list shows now, in order; memoise it so an unchanged order keeps its identity.
 * @example
 * const ids = useMemo(() => visible.map((row) => row.id), [visible]);
 * usePublishListOrder("people", ids);
 */
export function usePublishListOrder(key: string | undefined, ids: readonly string[]): void {
  const publish = useListOrderPublisher(key);
  useEffect(() => publish(ids), [publish, ids]);
}
