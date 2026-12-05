/**
 * Stackra file contract:
 * Purpose: the registry entry of `free/data-table` (Data table).
 * Boundary: data only; its words live in `assets/lang/{en,ar}/showcase.json`, its API in the generated `api/`.
 * Runtime: isomorphic
 * Governing contract: showcase redesign spec (2026-10-27) section 2.1; STA-3297 (the column editor and saved views folders feed the API).
 */
import type { ComponentEntry } from "#src/types/component-entry.type";

/** The Data table entry of the component registry. */
export const FREE_DATA_TABLE: ComponentEntry = {
  slug: "data-table",
  tier: "free",
  category: "data_display",
  platforms: ["react", "native"],
  packageName: "@stackra/ui",
  exportName: "DataTable",
  // the column editor and the saved views have their own folders
  folders: ["data-table", "column-chooser", "saved-views"],
  parts: ["DataTable", "ColumnEditor", "SavedViews"],
  hero: {},
  examples: [
    { id: "basics", card: true },
    { id: "sorting", platforms: ["react"] },
    { id: "row-actions" },
    { id: "selection" },
    { id: "filter-slot", platforms: ["react"] },
    { id: "states" },
    { id: "paging", platforms: ["react"] },
    { id: "live" },
    { id: "grouped" },
    { id: "tools" },
    { id: "column-editor", platforms: ["react"] },
    { id: "reorder-resize", platforms: ["react"] },
    { id: "pinned", platforms: ["react"] },
    { id: "density", platforms: ["react"] },
    { id: "aggregates", platforms: ["react"] },
    { id: "multi-sort", platforms: ["react"] },
    { id: "row-reorder", platforms: ["react"] },
    { id: "hover-actions", platforms: ["react"] },
    { id: "expandable-rows", platforms: ["react"] },
    { id: "row-panel", platforms: ["react"] },
    { id: "inline-edit", platforms: ["react"] },
    { id: "select-all-pages", platforms: ["react"] },
    { id: "virtual", platforms: ["react"] },
    { id: "tamo", platforms: ["react"] },
  ],
  related: ["free/data-view", "free/collection-engine", "free/data-grid"],
  tokens: ["color.surface", "radius.base", "color.border"],
  keywords: [
    "grid",
    "rows",
    "sort",
    "table",
    "columns",
    "pin",
    "resize",
    "density",
    "totals",
    "reorder",
    "expand",
    "context menu",
    "inline edit",
    "side panel",
    "select all",
    "virtual scrolling",
    "10k rows",
  ],
};
