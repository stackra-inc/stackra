/**
 * Stackra file contract:
 * Purpose: `CatalogueBarrel`, what the catalogue check knows about one entry barrel of @stackra/ui: its value exports
 *          and the component folders they come from.
 * Boundary: a type only, in its own file (ADR 0305); `readCatalogueInput` fills it from the barrel's source.
 * Runtime: node
 * Governing contract: STA-3297 (the catalogue check CI runs).
 */

/** One entry barrel of @stackra/ui (`./react`, `./native`, `./rich-text`). */
export interface CatalogueBarrel {
  /** Every value export the barrel names (`Button`, `useCollection`, HeroUI re-exports included); types are left out. */
  readonly names: ReadonlySet<string>;
  /** Every component folder the barrel re-exports from (`#react/<folder>/…`). */
  readonly folders: ReadonlySet<string>;
}
