/**
 * Stackra file contract:
 * Purpose: `CatalogueCheckInput`, what `checkCatalogue` reads: the registry, the component folders and entry barrels
 *          of @stackra/ui, and the API docs the catalogue ships.
 * Boundary: a type only, in its own file (ADR 0305); `readCatalogueInput` fills it from disk, tests from fixtures.
 * Runtime: node
 * Governing contract: STA-3297 (the catalogue check CI runs).
 */
import type { ApiDoc } from "../src/types/api-doc.type.ts";
import type { ComponentEntry } from "../src/types/component-entry.type.ts";
import type { CatalogueBarrel } from "./catalogue-barrel.type.ts";

/** The inputs of the catalogue check. */
export interface CatalogueCheckInput {
  /** The registry entries; only `@stackra/ui` ones are checked (a module kit ships its own). */
  readonly entries: readonly ComponentEntry[];
  /** The component folders that hold a `*.props.ts` or `*.returns.ts`, per platform. */
  readonly folders: { readonly react: readonly string[]; readonly native: readonly string[] };
  /** The entry barrels by package subpath: `react`, `native` and any other (`rich-text`). */
  readonly barrels: Readonly<Record<string, CatalogueBarrel>>;
  /** The API docs the catalogue ships, one per entry and platform. */
  readonly docs: readonly ApiDoc[];
}
