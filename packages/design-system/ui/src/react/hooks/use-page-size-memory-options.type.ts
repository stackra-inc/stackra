/**
 * Stackra file contract:
 * Purpose: `UsePageSizeMemoryOptions`, what `usePageSizeMemory` takes: the list's key, and the scope, storage and sizes
 *          when they differ from the nearest `CollectionAdaptersProvider` and the defaults.
 * Boundary: types only.
 * Runtime: isomorphic
 * Governing contract: STA-3146 (owner plan "Tanel UI: components and patterns", S5, 2026-12-08).
 */
import type { CollectionMemoryStorage } from "#contracts/types/collection-memory-storage.type";

/** The options of `usePageSizeMemory`. */
export interface UsePageSizeMemoryOptions {
  /** The list's own key (for example `people`); left out, nothing is offered or remembered. */
  readonly key: string | undefined;
  /** The person and organisation; defaults to the provider's `scope`. `null` remembers nothing. */
  readonly scope?: string | null | undefined;
  /** Where the choice is kept; defaults to the provider's `storage`, then the browser's local storage. */
  readonly storage?: CollectionMemoryStorage | undefined;
  /** The sizes offered; defaults to `PAGE_SIZES` (10, 20, 50 and 100). */
  readonly sizes?: readonly number[] | undefined;
}
