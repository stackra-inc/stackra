/**
 * Stackra file contract:
 * Purpose: `usePageSizeMemory()`, a list's rows per page remembered for each person in each organisation: on open it
 *          puts the remembered size into the engine, or, when the person has chosen none, the engine's own starting
 *          size if it is offered and `DEFAULT_PAGE_SIZE` (20) otherwise; a size chosen through it is shown from the
 *          first page and kept under the scope and the list's key.
 * Boundary: plain React over a `useCollection` engine, so both runtimes may use it; the size is applied before the
 *           first paint, and again when the person, the organisation or the list changes. Without a scope nothing is
 *           read or written (a shared device never shows one person's choice to another), and a storage that throws only
 *           loses the convenience. A stored value the list does not offer is ignored. Sizes the app sets on the engine
 *           itself are never written.
 * Runtime: isomorphic
 * Governing contract: STA-3146 (owner plan "Tanel UI: components and patterns", S5, 2026-12-08: page sizes of 10, 20,
 *          50 and 100, 20 by default, remembered for each person in each organisation); ADR 0505 (one data family).
 */
import { use, useEffectEvent, useLayoutEffect, useState } from "react";

import type { CollectionController } from "#contracts/types/collection-controller.type";
import type { CollectionItem } from "#contracts/types/collection-item.type";
import type { CollectionMemoryStorage } from "#contracts/types/collection-memory-storage.type";
import { DEFAULT_PAGE_SIZE } from "#core/constants/default-page-size.constant";
import { LOCAL_COLLECTION_MEMORY_STORAGE } from "#core/constants/local-collection-memory-storage.constant";
import { PAGE_SIZES } from "#core/constants/page-sizes.constant";
import { pageSizeMemoryKeyOf } from "#core/functions/page-size-memory-key-of.function";
import { rememberedPageSizeOf } from "#core/functions/remembered-page-size-of.function";
import { CollectionAdaptersContext } from "#react/hooks/collection-adapters-context";
import type { PageSizeMemory } from "#react/hooks/page-size-memory.type";
import type { UsePageSizeMemoryOptions } from "#react/hooks/use-page-size-memory-options.type";

/** No sizes: a list without a key offers none. */
const NO_SIZES: readonly number[] = Object.freeze([]);

/** The text under `key`, or null when the storage has none or refuses. */
function readSafely(storage: CollectionMemoryStorage, key: string): string | null {
  try {
    return storage.getItem(key);
  } catch {
    return null;
  }
}

/**
 * The remembered rows per page of a list.
 *
 * @param collection - the list's engine
 * @param options - the list's `key`, and the scope, storage and sizes when not the provider's and the defaults
 * @returns the sizes to offer, the size shown and how to choose one
 * @example
 * const memory = usePageSizeMemory(collection, { key: "people" });
 * <Select items={memory.pageSizes.map(…)} value={String(memory.pageSize)} onChange={(key) => memory.setPageSize(Number(key))} />
 */
export function usePageSizeMemory<TItem extends CollectionItem = CollectionItem>(
  collection: CollectionController<TItem>,
  options: UsePageSizeMemoryOptions,
): PageSizeMemory {
  const adapters = use(CollectionAdaptersContext);
  const { key } = options;
  const scope = options.scope === undefined ? (adapters.scope ?? null) : options.scope;
  const storage = options.storage ?? adapters.storage ?? LOCAL_COLLECTION_MEMORY_STORAGE;
  const sizes: readonly number[] = options.sizes ?? PAGE_SIZES;
  const isOn = key !== undefined && sizes.length > 0;
  const memoryKey =
    key !== undefined && isOn && scope !== null && scope !== ""
      ? pageSizeMemoryKeyOf(scope, key)
      : null;
  // The engine's own starting size, before any memory was put into it: a person with nothing remembered starts there.
  const [startSize] = useState(() => collection.state.pageSize);
  const sizesText = sizes.join(",");

  // Puts the size kept under `kept` (or the starting one) into the latest engine.
  const putRemembered = useEffectEvent(
    (kept: string | null, from: CollectionMemoryStorage, offeredText: string) => {
      const offered = offeredText.split(",").map(Number);
      const remembered =
        kept === null ? undefined : rememberedPageSizeOf(readSafely(from, kept), offered);
      const fallback = offered.includes(DEFAULT_PAGE_SIZE) ? DEFAULT_PAGE_SIZE : offered[0];
      const size = remembered ?? (offered.includes(startSize) ? startSize : fallback);
      if (size !== undefined && size !== collection.state.pageSize)
        collection.update({ pageSize: size });
    },
  );

  // On open, and when the person, the organisation, the storage or the list changes, before the first paint.
  useLayoutEffect(() => {
    if (isOn) putRemembered(memoryKey, storage, sizesText);
  }, [isOn, memoryKey, storage, sizesText]);

  /** Shows `pageSize` from the first page and keeps it for the person, when one is known. */
  const setPageSize = (pageSize: number) => {
    collection.setPageSize(pageSize);
    if (memoryKey === null) return;
    try {
      storage.setItem(memoryKey, String(pageSize));
    } catch {
      // Storage is a convenience: the size still holds for this visit.
    }
  };

  return {
    pageSizes: isOn ? sizes : NO_SIZES,
    pageSize: collection.state.pageSize,
    setPageSize,
    isRemembered: memoryKey !== null,
  };
}
