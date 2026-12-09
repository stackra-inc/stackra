/**
 * Stackra file contract:
 * Purpose: `useCollectionAddress()`, a list's search, filters, sort and page kept in the address bar, so a filtered list
 *          can be shared as a link, a reload opens it as it was, and Back undoes a filter. The first list on the page
 *          to ask owns the address; any other keeps its state in memory. Opening, the list takes what the address
 *          holds (before the first paint) and writes its whole state back in place. Afterwards each change is written:
 *          typing a search replaces the history entry, any other change adds one; and an address that changes from
 *          outside (Back, Forward, a link) is put into the engine.
 * Boundary: plain React over a `useCollection` engine and a `CollectionAddress` (the browser's by default, the app's
 *           router through `CollectionAdaptersProvider`); it never imports a router. Keep the adapter stable (a new one
 *           each render means listening again each render). The address keys are `collectionAddressOf`'s and
 *           `collectionAddressWith`'s; every other key of the address is the app's and is kept. A page is written only
 *           for numbered pages. The list's own starting sort stays out of the address. An engine whose
 *           `CollectionStore` answers later (an async store) may put its saved state over what the address opened with;
 *           a synchronous store's state is read first, and the address wins over it.
 * Runtime: isomorphic
 * Governing contract: STA-3146 (owner plan "Tanel UI: components and patterns", S5, 2026-12-08: search, filters, sort and
 *          page in the address; typing replaces the entry, other changes add one; the first table owns the address;
 *          the router injected as read and write functions); ADR 0505 (one data family).
 */
import {
  use,
  useCallback,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useReducer,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";

import type { CollectionPaging } from "#contracts/enums/collection-paging.enum";
import type { CollectionAddressState } from "#contracts/types/collection-address-state.type";
import type { CollectionController } from "#contracts/types/collection-controller.type";
import type { CollectionItem } from "#contracts/types/collection-item.type";
import type { CollectionState } from "#contracts/types/collection-state.type";
import type { SortDescriptor } from "#contracts/types/sort-descriptor.type";
import { WINDOW_COLLECTION_ADDRESS } from "#core/constants/window-collection-address.constant";
import { claimCollectionAddress } from "#core/functions/claim-collection-address.function";
import { collectionAddressOf } from "#core/functions/collection-address-of.function";
import { collectionAddressPatchOf } from "#core/functions/collection-address-patch-of.function";
import { collectionAddressStateOf } from "#core/functions/collection-address-state-of.function";
import { collectionAddressWith } from "#core/functions/collection-address-with.function";
import type { CollectionAddressBinding } from "#react/hooks/collection-address-binding.type";
import { CollectionAdaptersContext } from "#react/hooks/collection-adapters-context";
import type { UseCollectionAddressOptions } from "#react/hooks/use-collection-address-options.type";

/** Nothing to listen to: a list without the address, or an address that cannot announce changes. */
const NO_SUBSCRIBE = () => () => {};

/** The empty query: the server's snapshot, and a list without the address. */
const NO_QUERY = () => "";

/** A query string without its leading `?`. */
const bare = (query: string): string => (query.startsWith("?") ? query.slice(1) : query);

/** The list's part of the address for a state, as text: the same state always gives the same text. */
const textOf = (
  state: Pick<CollectionState, "search" | "filter" | "sort" | "page">,
  baseSort: readonly SortDescriptor[],
  paging: CollectionPaging,
): string => collectionAddressWith("", collectionAddressStateOf(state, { baseSort, paging }));

/** The address part without its search, as text, to tell typing from every other change. */
const withoutSearch = (address: CollectionAddressState): string =>
  collectionAddressWith("", { ...address, search: undefined });

/**
 * Keeps a list's state in the address bar.
 *
 * @param collection - the list's engine
 * @param options - `isEnabled`, and the address when not the provider's or the browser's
 * @returns whether this list owns the address
 * @example
 * const collection = useCollection({ columns, items, paging: "page" });
 * useCollectionAddress(collection, { isEnabled: true });
 */
export function useCollectionAddress<TItem extends CollectionItem = CollectionItem>(
  collection: CollectionController<TItem>,
  options: UseCollectionAddressOptions,
): CollectionAddressBinding {
  const adapters = use(CollectionAdaptersContext);
  const { isEnabled } = options;
  const address = options.address ?? adapters.address ?? WINDOW_COLLECTION_ADDRESS;
  const [token] = useState(() => Symbol("collection-address"));
  // The sort the list started on, left out of the address.
  const [baseSort] = useState(() => collection.state.sort);
  const [isOwner, setOwner] = useState(false);
  // The text of the list's part the address and the engine last agreed on.
  const agreed = useRef<string | null>(null);
  // The list's own writes never announce, so React's snapshot of the address would stay at the last render's, and a
  // Back to that very entry would go unheard. One more render after each write keeps the snapshot current.
  const [, rendered] = useReducer((count: number) => count + 1, 0);

  const subscribe = useCallback(
    (listener: () => void) =>
      isEnabled && address.subscribe ? address.subscribe(listener) : NO_SUBSCRIBE(),
    [isEnabled, address],
  );
  const read = useCallback(() => (isEnabled ? address.read() : ""), [isEnabled, address]);
  const query = useSyncExternalStore(subscribe, read, NO_QUERY);

  const { state, paging } = collection;
  const stateText = isOwner ? textOf(state, baseSort, paging) : "";

  // Opening: what the address holds goes into the engine, and the whole state goes back into the address, in place.
  const open = useEffectEvent(() => {
    const now = bare(address.read());
    const patch = collectionAddressPatchOf(collectionAddressOf(now), {
      current: state,
      baseSort,
      paging,
      columnIds: collection.columns.map((column) => column.id),
      isPartial: true,
    });
    if (Object.keys(patch).length > 0) collection.update(patch);
    const opened = collectionAddressStateOf({ ...state, ...patch }, { baseSort, paging });
    const next = collectionAddressWith(now, opened);
    if (next !== now) address.write(next, { replace: true });
    agreed.current = collectionAddressWith("", opened);
  });

  // The engine changed: write it into the address.
  const write = useEffectEvent((text: string) => {
    if (text === agreed.current) return;
    agreed.current = text;
    const now = bare(address.read());
    const parts = collectionAddressStateOf(state, { baseSort, paging });
    const next = collectionAddressWith(now, parts);
    if (next === now) return;
    // Typing a search replaces the entry; a filter, a sort or a page is a new one, so Back undoes it.
    const isTyping = withoutSearch(collectionAddressOf(now)) === withoutSearch(parts);
    address.write(next, { replace: isTyping });
    rendered();
  });

  // The address changed from outside (Back, Forward, a link): put it into the engine.
  const take = useEffectEvent((said: string) => {
    const parts = collectionAddressOf(said);
    if (collectionAddressWith("", parts) === agreed.current) return;
    const patch = collectionAddressPatchOf(parts, {
      current: state,
      baseSort,
      paging,
      columnIds: collection.columns.map((column) => column.id),
      isPartial: false,
    });
    collection.update(patch);
    agreed.current = textOf({ ...state, ...patch }, baseSort, paging);
  });

  // Claim the address and open from it, before the first paint.
  useLayoutEffect(() => {
    if (!isEnabled) return;
    const release = claimCollectionAddress(token);
    if (release === null) return;
    open();
    // oxlint-disable-next-line react/set-state-in-effect -- reason: the address bar is outside React; whether this list owns it is known only once the claim is made
    setOwner(true);
    return () => {
      release();
      setOwner(false);
    };
  }, [isEnabled, token]);

  useEffect(() => {
    if (isOwner) write(stateText);
  }, [isOwner, stateText]);

  useLayoutEffect(() => {
    if (isOwner) take(query);
  }, [isOwner, query]);

  return { isOwner };
}
