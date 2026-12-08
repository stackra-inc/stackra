/**
 * Stackra file contract:
 * Purpose: `useListOrderPublisher(key)`, a stable function that publishes a list's current order under `key`, for a
 *          component that reports its order through a callback (a table's `onRowOrderChange`); the order is withdrawn
 *          when the caller leaves the screen or `key` changes.
 * Boundary: internal, in the shared React layer (web and native); writes `LIST_ORDER_STORE` only when called, never
 *           during render. Each caller owns its own token, so it never withdraws another list's order.
 * Runtime: isomorphic
 * Governing contract: ADR 0004 §1 (the shared React layer); STA-3747 (plan S4, owner approval 2026-12-08).
 */
import { useCallback, useEffect, useState } from "react";

import { LIST_ORDER_STORE } from "#core/constants/list-order-store.constant";

/**
 * A publisher of the list's order under `key`.
 *
 * @param key - the list's key; undefined makes the publisher a no-op.
 * @returns a function to call with the ids the list shows now, in order (every page, after search, filters and sort).
 * @example
 * <DataTable onRowOrderChange={useListOrderPublisher("people")} />
 */
export function useListOrderPublisher(key: string | undefined): (ids: readonly string[]) => void {
  const [owner] = useState(() => Symbol("list-order"));
  useEffect(
    () => () => {
      if (key !== undefined) LIST_ORDER_STORE.withdraw(key, owner);
    },
    [key, owner],
  );
  return useCallback(
    (ids: readonly string[]) => {
      if (key !== undefined) LIST_ORDER_STORE.publish(key, ids, owner);
    },
    [key, owner],
  );
}
