/**
 * Stackra file contract:
 * Purpose: `createListOrderStore()`, a store of the orders lists show right now, by key: a list publishes its ids, a
 *          record drawer opened from it reads them, and the list withdraws them when it leaves the screen.
 * Boundary: plain module state, no React: a drawer reached by its own route is not inside its list's React tree (the
 *           page and the drawer render as siblings), so a context could not carry the order between them. Each key
 *           remembers its publisher, so a list that left cannot withdraw the order a newer list published.
 * Runtime: isomorphic
 * Governing contract: STA-3747 (plan S4, owner approval 2026-12-08: the pager follows the list as it is filtered and
 *          sorted right now).
 */
import { sameOrder } from "#core/functions/same-order.function";
import type { ListOrderStore } from "#core/types/list-order-store.type";

/**
 * A new, empty store.
 *
 * @returns the store; nothing is shared with any other store.
 * @example
 * const store = createListOrderStore();
 * const owner = Symbol("people");
 * store.publish("people", ["p1", "p2"], owner);
 * store.read("people"); // ["p1", "p2"]
 */
export function createListOrderStore(): ListOrderStore {
  const orders = new Map<string, { readonly ids: readonly string[]; readonly owner: symbol }>();
  const listeners = new Set<() => void>();
  const emit = () => {
    for (const listener of listeners) listener();
  };
  return {
    publish(key, ids, owner) {
      const current = orders.get(key);
      if (current?.owner === owner && sameOrder(current.ids, ids)) return;
      orders.set(key, { ids: [...ids], owner });
      emit();
    },
    withdraw(key, owner) {
      if (orders.get(key)?.owner !== owner) return;
      orders.delete(key);
      emit();
    },
    read: (key) => orders.get(key)?.ids,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
