/**
 * Stackra file contract:
 * Purpose: `CatalogueReport`, what `checkCatalogue` found: errors fail the check (and CI), notes are printed only.
 * Boundary: a type only, in its own file (ADR 0305).
 * Runtime: node
 * Governing contract: STA-3297 (the catalogue check CI runs).
 */

/** The outcome of the catalogue check. */
export interface CatalogueReport {
  /** Findings that fail the check. */
  readonly errors: readonly string[];
  /** Informational lines: internal folders that are not exported, and so need no entry. */
  readonly notes: readonly string[];
}
