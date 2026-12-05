/**
 * Stackra file contract:
 * Purpose: `UiCatalogueRow`, one component row of the catalogue @stackra/ui ships (`assets/data/catalogue/index.json`),
 *          as `ui_search` reads and returns it.
 * Boundary: a type only (ADR 0305); the shape is written by @stackra/showcase's gen (`genCatalogue`), so this names
 *           only the fields the tools read and keeps the rest open.
 * Runtime: isomorphic
 * Governing contract: STA-3297 (ask 4: offline `ui_search` and `ui_describe`); ADR 0521 decision 11.
 */

/** One component of the @stackra/ui catalogue index. */
export interface UiCatalogueRow {
  /** The registry key, `free/button`. */
  readonly key: string;
  /** The slug, `button`; its record is `components/<slug>.json`. */
  readonly slug: string;
  /** The export, `Button`. */
  readonly name: string;
  /** The English title. */
  readonly title: string;
  /** The English one-line description. */
  readonly description: string;
  /** The showcase category, `actions`. */
  readonly category: string;
  /** The platforms it ships on: `react`, `native` or both. */
  readonly platforms: readonly string[];
  /** Its compound parts, `["Tabs", "Tabs.List"]`. */
  readonly parts: readonly string[];
  /** English search words. */
  readonly keywords: readonly string[];
  /** The import line per platform. */
  readonly imports: Readonly<Record<string, string>>;
  /** Its record, relative to the catalogue folder. */
  readonly file: string;
  /** `planned`, `new` or another status chip, when it has one. */
  readonly status?: string;
}
