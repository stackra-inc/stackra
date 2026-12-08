/**
 * Stackra file contract:
 * Purpose: `CollectionAdapters`, what an app tells its lists about the world around them: who is using them (the person
 *          in the organisation they are working in, as one opaque scope), where a person's choices are remembered, and
 *          the address bar a list may keep its state in.
 * Boundary: types only; `CollectionAdaptersProvider` hands them to every list below it and a list's own props win. A
 *           list never learns more about the person than the scope string.
 * Runtime: isomorphic
 * Governing contract: STA-3146 (owner plan "Tanel UI: components and patterns", S5, 2026-12-08: the router, the storage
 *          and the "who is the user" key are injected through adapters); ADR 0505 (one data family).
 */
import type { CollectionAddress } from "#contracts/types/collection-address.type";
import type { CollectionMemoryStorage } from "#contracts/types/collection-memory-storage.type";

/** The adapters of the data family. */
export interface CollectionAdapters {
  /**
   * The person and the organisation a choice is remembered for, as one opaque string (for example the person's id
   * and the organisation's id, joined by a dot). `null` or left out, nothing is read or written, so a second person
   * on a shared device never sees the first one's choices; the choice still lasts for the visit.
   */
  readonly scope?: string | null | undefined;
  /** Where a person's choices are kept. Defaults to the browser's local storage. */
  readonly storage?: CollectionMemoryStorage | undefined;
  /** The address bar a list keeps its search, filters, sort and page in. Defaults to the browser's own. */
  readonly address?: CollectionAddress | undefined;
}
