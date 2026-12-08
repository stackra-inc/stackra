/**
 * Stackra file contract:
 * Purpose: `CollectionAdaptersProvider`, where an app tells every list below it who is using it (`scope`: the person in
 *          their organisation), where that person's choices are kept (`storage`) and which address bar a list may keep
 *          its state in (`address`, the app's router). A provider inside another keeps what the outer one set and
 *          replaces only what it sets itself.
 * Boundary: plain context, no state of its own; draws nothing but its children. A list's own props win over it.
 * Runtime: browser
 * Governing contract: STA-3146 (owner plan "Tanel UI: components and patterns", S5, 2026-12-08: the router, the storage
 *          and the "who is the user" key are injected through adapters); ADR 0505 (one data family).
 */
import { use, useMemo, type ReactElement } from "react";

import type { CollectionAdapters } from "#contracts/types/collection-adapters.type";
import type { CollectionAdaptersProviderProps } from "#react/data-table/collection-adapters-provider.props";
import { CollectionAdaptersContext } from "#react/hooks/collection-adapters-context";

/**
 * Gives the lists below their adapters.
 *
 * @example
 * <CollectionAdaptersProvider scope={`${user.id}.${organisation.id}`} address={routerAddress}>
 *   <DataTable label="People" items={people} columns={columns} pageSizeKey="people" hasUrlState />
 * </CollectionAdaptersProvider>
 */
export function CollectionAdaptersProvider({
  children,
  scope,
  storage,
  address,
}: CollectionAdaptersProviderProps): ReactElement {
  const outer = use(CollectionAdaptersContext);
  const value = useMemo<CollectionAdapters>(
    () => ({
      ...outer,
      ...(scope === undefined ? {} : { scope }),
      ...(storage === undefined ? {} : { storage }),
      ...(address === undefined ? {} : { address }),
    }),
    [outer, scope, storage, address],
  );
  return <CollectionAdaptersContext value={value}>{children}</CollectionAdaptersContext>;
}
