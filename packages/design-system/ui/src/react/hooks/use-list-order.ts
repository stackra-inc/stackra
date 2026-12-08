/**
 * Stackra file contract:
 * Purpose: `useListOrder(key)`, the order a list published under `key`, kept current: the component re-renders when
 *          the list is filtered, sorted, paged into new rows or leaves the screen.
 * Boundary: internal, in the shared React layer (web and native); reads `LIST_ORDER_STORE` through
 *           `useSyncExternalStore`, and answers undefined on the server, where no list has published yet.
 * Runtime: isomorphic
 * Governing contract: ADR 0004 §1 (the shared React layer); STA-3747 (plan S4, owner approval 2026-12-08).
 */
import { useCallback, useSyncExternalStore } from "react";

import { LIST_ORDER_STORE } from "#core/constants/list-order-store.constant";

/** No order on the server. */
const NONE = (): undefined => undefined;

/**
 * The ids the list under `key` shows now, in order.
 *
 * @param key - the list's key; undefined reads nothing.
 * @returns the ids, or undefined while no list publishes under `key`.
 * @example
 * const ids = useListOrder("people");
 */
export function useListOrder(key: string | undefined): readonly string[] | undefined {
  const read = useCallback(
    () => (key === undefined ? undefined : LIST_ORDER_STORE.read(key)),
    [key],
  );
  return useSyncExternalStore(LIST_ORDER_STORE.subscribe, read, NONE);
}
