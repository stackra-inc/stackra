/**
 * Stackra file contract:
 * Purpose: the registry entry of `free/record-pager` (RecordPager, with RecordSaveActions).
 * Boundary: data only; its words live in `assets/lang/{en,ar}/showcase.json`, its API in the generated `api/`.
 * Runtime: isomorphic
 * Governing contract: showcase redesign spec (2026-10-27) section 2.1; STA-3747 (plan S4, owner approval 2026-12-08).
 */
import type { ComponentEntry } from "#src/types/component-entry.type";

/** The RecordPager entry of the component registry. */
export const FREE_RECORD_PAGER: ComponentEntry = {
  slug: "record-pager",
  tier: "free",
  category: "navigation",
  platforms: ["react", "native"],
  packageName: "@stackra/ui",
  exportName: "RecordPager",
  parts: ["RecordPager", "RecordSaveActions"],
  hero: {},
  examples: [
    { id: "view", card: true },
    { id: "edit", platforms: ["react"] },
    { id: "arabic", platforms: ["react"] },
  ],
  related: ["free/drawer", "free/data-table", "free/pagination"],
  tokens: ["font.tabular"],
  keywords: ["record pager", "previous", "next", "j and k", "save and next", "drawer"],
  status: "new",
};
