/**
 * Stackra file contract:
 * Purpose: `CollectionAdaptersProviderProps`, the props of `CollectionAdaptersProvider`: the data family's adapters
 *          (`scope`, `storage`, `address`) and what they reach.
 * Boundary: types only.
 * Runtime: browser
 * Governing contract: STA-3146 (owner plan "Tanel UI: components and patterns", S5, 2026-12-08); ADR 0305 (one
 *          declaration per file).
 */
import type { ReactNode } from "react";

import type { CollectionAdapters } from "#contracts/types/collection-adapters.type";

/** Props of CollectionAdaptersProvider. */
export type CollectionAdaptersProviderProps = CollectionAdapters & {
  /** The part of the app whose lists use these adapters. */
  readonly children?: ReactNode;
};
