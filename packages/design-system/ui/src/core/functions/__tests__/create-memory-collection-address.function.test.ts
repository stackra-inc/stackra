/**
 * Stackra file contract:
 * Purpose: proves the memory address bar behaves as a browser's: it opens on a link, a write replaces the entry or adds
 *          one (dropping the entries ahead), Back and Forward walk the entries and tell the listeners, a list's own
 *          writes tell nobody, and a followed link adds an entry and tells.
 * Boundary: pure; no DOM.
 * Runtime: node
 * Governing contract: STA-3146 (owner plan "Tanel UI: components and patterns", S5, 2026-12-08); ADR 0022 (test
 *          placement).
 */
import { createMemoryCollectionAddress } from "#core/functions/create-memory-collection-address.function";

describe("createMemoryCollectionAddress", () => {
  it("opens on a link, with or without the leading ?", () => {
    expect(createMemoryCollectionAddress("?q=ada").read()).toBe("q=ada");
    expect(createMemoryCollectionAddress().read()).toBe("");
  });

  it("replaces the entry or adds one, and walks the entries with Back and Forward", () => {
    const address = createMemoryCollectionAddress("q=a");
    const heard = vi.fn();
    const stop = address.subscribe(heard);
    address.write("q=ab", { replace: true });
    address.write("q=ab&page=2", { replace: false });
    expect(address.entries()).toEqual(["q=ab", "q=ab&page=2"]);
    expect(heard).not.toHaveBeenCalled();
    expect(address.back()).toBe(true);
    expect(address.read()).toBe("q=ab");
    expect(address.back()).toBe(false);
    expect(address.forward()).toBe(true);
    expect(address.forward()).toBe(false);
    expect(heard).toHaveBeenCalledTimes(2);
    stop();
    address.back();
    expect(heard).toHaveBeenCalledTimes(2);
  });

  it("drops the entries ahead when a new one is added after Back, and tells when a link is followed", () => {
    const address = createMemoryCollectionAddress();
    address.write("page=2", { replace: false });
    address.write("page=3", { replace: false });
    address.back();
    const heard = vi.fn();
    address.subscribe(heard);
    address.open("?f.status=paid");
    expect(address.entries()).toEqual(["", "page=2", "f.status=paid"]);
    expect(heard).toHaveBeenCalledTimes(1);
  });
});
