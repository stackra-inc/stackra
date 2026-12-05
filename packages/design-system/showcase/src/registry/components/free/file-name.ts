/**
 * Stackra file contract:
 * Purpose: the registry entry of `free/file-name` (FileName).
 * Boundary: data only; its words live in `assets/lang/{en,ar}/showcase.json`, its API in the generated `api/`.
 * Runtime: isomorphic
 * Governing contract: showcase redesign spec (2026-10-27) section 2.1; STA-3297 (every exported component has
 *                     an entry, so the catalogue shipped in @stackra/ui covers it).
 */
import type { ComponentEntry } from "#src/types/component-entry.type";

/** The FileName entry of the component registry. */
export const FREE_FILE_NAME: ComponentEntry = {
  slug: "file-name",
  tier: "free",
  category: "data_display",
  platforms: ["react"],
  packageName: "@stackra/ui",
  exportName: "FileName",
  parts: ["FileName"],
  hero: {},
  // one usage example; the showcase demos come later (a missing demo is reported, never fatal)
  examples: [{ id: "usage", card: true }],
  related: ["free/bidi", "free/attachment-card", "free/truncate"],
  tokens: ["color.foreground"],
  keywords: ["file name", "bidi", "extension", "arabic"],
};
