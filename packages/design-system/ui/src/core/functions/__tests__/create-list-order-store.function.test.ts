/**
 * Stackra file contract:
 * Purpose: proves a list order store keeps each key's order, wakes its listeners on a change but not on a repeat of
 *          the same order, lets only the publisher withdraw its order (a list that left cannot remove a newer list's),
 *          keeps its own copy of the ids, stops calling a listener that unsubscribed, and shares nothing between stores.
 * Boundary: unit test of plain module state; no React.
 * Runtime: isomorphic
 * Governing contract: ADR 0022 (test placement); STA-3747.
 */
import { createListOrderStore } from "#core/functions/create-list-order-store.function";

describe("createListOrderStore", () => {
  it("keeps each key's order and wakes listeners only on a change", () => {
    const store = createListOrderStore();
    const owner = Symbol("people");
    const listener = vi.fn();
    store.subscribe(listener);
    store.publish("people", ["p1", "p2"], owner);
    expect(store.read("people")).toEqual(["p1", "p2"]);
    expect(listener).toHaveBeenCalledTimes(1);
    store.publish("people", ["p1", "p2"], owner);
    expect(listener).toHaveBeenCalledTimes(1);
    store.publish("people", ["p2", "p1"], owner);
    expect(store.read("people")).toEqual(["p2", "p1"]);
    expect(listener).toHaveBeenCalledTimes(2);
    expect(store.read("orders")).toBeUndefined();
  });

  it("lets only the publisher withdraw its order", () => {
    const store = createListOrderStore();
    const first = Symbol("first");
    const second = Symbol("second");
    store.publish("people", ["p1"], first);
    store.publish("people", ["p9"], second);
    store.withdraw("people", first);
    expect(store.read("people")).toEqual(["p9"]);
    store.withdraw("people", second);
    expect(store.read("people")).toBeUndefined();
  });

  it("copies the ids it is given", () => {
    const store = createListOrderStore();
    const ids = ["p1", "p2"];
    store.publish("people", ids, Symbol("people"));
    ids.push("p3");
    expect(store.read("people")).toEqual(["p1", "p2"]);
  });

  it("stops calling a listener that unsubscribed, and shares nothing with another store", () => {
    const store = createListOrderStore();
    const other = createListOrderStore();
    const listener = vi.fn();
    const stop = store.subscribe(listener);
    stop();
    store.publish("people", ["p1"], Symbol("people"));
    expect(listener).not.toHaveBeenCalled();
    expect(other.read("people")).toBeUndefined();
  });
});
