/**
 * Stackra file contract:
 * Purpose: `UiSearchOptions`, the filters of `searchUiCatalogue`: a platform, a category and how many hits to return.
 * Boundary: a type only (ADR 0305).
 * Runtime: isomorphic
 * Governing contract: STA-3297 (ask 4: `ui_search`).
 */

/** Filters of a catalogue search. */
export interface UiSearchOptions {
  /** Only components that ship on this platform. */
  readonly platform?: "react" | "native";
  /** Only components of this showcase category (`charts`, `inputs_and_forms`). */
  readonly category?: string;
  /** The most hits returned; 10 when left out. */
  readonly limit?: number;
}
