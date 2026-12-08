/**
 * Stackra file contract:
 * Purpose: `createMemoryCollectionAddress()`, an address bar in memory for tests and demos: writes replace the entry or
 *          add one after it (dropping the entries ahead, as a browser does), Back and Forward walk the entries, and a
 *          followed link adds one.
 * Boundary: like the browser, a list's own writes are not announced; Back, Forward and `open` are. No window is used.
 * Runtime: isomorphic
 * Governing contract: STA-3146 (owner plan "Tanel UI: components and patterns", S5, 2026-12-08: tests for share,
 *          reload and Back; the router injected).
 */
import type { MemoryCollectionAddress } from "#core/types/memory-collection-address.type";

/** A query string without its leading `?`. */
const bare = (query: string): string => (query.startsWith("?") ? query.slice(1) : query);

/**
 * An address bar in memory.
 *
 * @param initial - the query string it opens on, with or without `?` (a shared link)
 * @returns the address, with its history
 * @example
 * const address = createMemoryCollectionAddress("q=ada");
 * address.write("q=ada&page=2", { replace: false });
 * address.back(); // true, and address.read() is "q=ada" again
 */
export function createMemoryCollectionAddress(initial = ""): MemoryCollectionAddress {
  const entries: string[] = [bare(initial)];
  let index = 0;
  const listeners = new Set<() => void>();
  const tell = () => {
    for (const listener of listeners) listener();
  };
  const push = (query: string) => {
    entries.splice(index + 1, entries.length - index - 1, bare(query));
    index = entries.length - 1;
  };
  return {
    read: () => entries[index] ?? "",
    write: (query, { replace }) => {
      if (replace) entries[index] = bare(query);
      else push(query);
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    back: () => {
      if (index === 0) return false;
      index -= 1;
      tell();
      return true;
    },
    forward: () => {
      if (index >= entries.length - 1) return false;
      index += 1;
      tell();
      return true;
    },
    open: (query) => {
      push(query);
      tell();
    },
    entries: () => [...entries],
  };
}
