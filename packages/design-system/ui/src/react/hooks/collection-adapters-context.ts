/**
 * Stackra file contract:
 * Purpose: `CollectionAdaptersContext`, the data family's adapters as the nearest `CollectionAdaptersProvider` gives
 *          them (who is using the lists, where their choices are kept, the address bar), or none.
 * Boundary: the context only; the provider is in `react/data-table`. Without a provider every adapter is left out and
 *           the hooks use their defaults (nothing remembered, the browser's address bar).
 * Runtime: isomorphic
 * Governing contract: STA-3146 (owner plan "Tanel UI: components and patterns", S5, 2026-12-08: adapters injected).
 */
import { createContext } from "react";

import type { CollectionAdapters } from "#contracts/types/collection-adapters.type";

/** The adapters of the lists below, or none. */
export const CollectionAdaptersContext = createContext<CollectionAdapters>(Object.freeze({}));
