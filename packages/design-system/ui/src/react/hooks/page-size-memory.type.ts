/**
 * Stackra file contract:
 * Purpose: `PageSizeMemory`, what `usePageSizeMemory` answers: the sizes to offer, the size shown, how to choose one,
 *          and whether the choice is remembered.
 * Boundary: types only.
 * Runtime: isomorphic
 * Governing contract: STA-3146 (owner plan "Tanel UI: components and patterns", S5, 2026-12-08).
 */

/** A list's rows-per-page choice. */
export interface PageSizeMemory {
  /** The sizes to offer; empty when the list has no key, so nothing is offered. */
  readonly pageSizes: readonly number[];
  /** The rows per page the engine shows now. */
  readonly pageSize: number;
  /** Chooses a size: the engine shows it from the first page, and it is remembered when a scope is known. */
  readonly setPageSize: (pageSize: number) => void;
  /** True when a choice is kept for the person (a key and a scope); false when it lasts for the visit only. */
  readonly isRemembered: boolean;
}
