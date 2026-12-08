/**
 * Stackra file contract:
 * Purpose: `LIST_ORDER_STORE`, the one store of list orders a page shares: `usePublishListOrder` and
 *          `useListOrderPublisher` write to it, `useListOrder` and the record pager read from it.
 * Boundary: internal: the shared React hooks import it by path; no entry exports it. Lists write it only from effects,
 *           so server rendering never fills it.
 * Runtime: isomorphic
 * Governing contract: STA-3747 (plan S4, owner approval 2026-12-08).
 */
import { createListOrderStore } from "#core/functions/create-list-order-store.function";
import type { ListOrderStore } from "#core/types/list-order-store.type";

/** The page's store of list orders. */
export const LIST_ORDER_STORE: ListOrderStore = createListOrderStore();
