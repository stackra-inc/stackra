/**
 * Stackra file contract:
 * Purpose: `ListOrderStore`, where lists publish the order of the records they show right now (search, filters and
 *          sort applied, across every page) under a key, and where a record pager reads it back.
 * Boundary: a type only; `createListOrderStore` makes one and `LIST_ORDER_STORE` is the page's shared one.
 * Runtime: isomorphic
 * Governing contract: ADR 0305 (rule 12: one declaration per file); STA-3747 (plan S4, owner approval 2026-12-08).
 */

/** The orders lists publish, by key. */
export interface ListOrderStore {
  /**
   * Publishes the order a list shows now under `key`; the same order again is a no-op, so readers are not woken.
   *
   * @param owner - the publisher's own token: only it may withdraw the order later.
   */
  readonly publish: (key: string, ids: readonly string[], owner: symbol) => void;
  /** Forgets the order under `key`, but only while `owner` is still the list that published it. */
  readonly withdraw: (key: string, owner: symbol) => void;
  /** The order published under `key`, or undefined when no list shows one. */
  readonly read: (key: string) => readonly string[] | undefined;
  /** Calls `listener` after every change; returns the function that stops it. */
  readonly subscribe: (listener: () => void) => () => void;
}
