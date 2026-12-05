/**
 * Stackra file contract:
 * Purpose: `UiSearchHit`, one component `searchUiCatalogue` found: its catalogue row and its score.
 * Boundary: a type only (ADR 0305).
 * Runtime: isomorphic
 * Governing contract: STA-3297 (ask 4: `ui_search`).
 */
import type { UiCatalogueRow } from "#core/types/ui-catalogue-row.type";

/** A component that matched a search, with its score (higher is better). */
export type UiSearchHit = UiCatalogueRow & { readonly score: number };
