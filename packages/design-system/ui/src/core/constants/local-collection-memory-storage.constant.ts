/**
 * Stackra file contract:
 * Purpose: `LOCAL_COLLECTION_MEMORY_STORAGE`, the default driver of the `CollectionMemoryStorage` port: the browser's
 *          local storage, read and written through `readStored` and `writeStored`.
 * Boundary: never throws: no window, a private window or a full quota read as nothing and drop the write, because
 *           remembering is a convenience and the list still works for the visit.
 * Runtime: isomorphic
 * Governing contract: STA-3146 (owner plan "Tanel UI: components and patterns", S5, 2026-12-08: the storage injected
 *          through an adapter, with a guarded default); ADR 0505 (one data family).
 */
import type { CollectionMemoryStorage } from "#contracts/types/collection-memory-storage.type";
import { readStored } from "#core/functions/read-stored.function";
import { writeStored } from "#core/functions/write-stored.function";

/** The browser's local storage, guarded. */
export const LOCAL_COLLECTION_MEMORY_STORAGE: CollectionMemoryStorage = Object.freeze({
  getItem: (key: string) => readStored(key) ?? null,
  setItem: (key: string, value: string) => writeStored(key, value),
});
