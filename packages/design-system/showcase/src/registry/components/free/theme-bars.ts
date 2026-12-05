/**
 * Stackra file contract:
 * Purpose: the registry entry of `free/theme-bars` (ThemeStatusBar).
 * Boundary: data only; its words live in `assets/lang/{en,ar}/showcase.json`, its API in the generated `api/`.
 * Runtime: isomorphic
 * Governing contract: showcase redesign spec (2026-10-27) section 2.1; STA-3297 (every exported component has
 *                     an entry, so the catalogue shipped in @stackra/ui covers it).
 */
import type { ComponentEntry } from "#src/types/component-entry.type";

/** The ThemeStatusBar entry of the component registry. */
export const FREE_THEME_BARS: ComponentEntry = {
  slug: "theme-bars",
  tier: "free",
  category: "foundations",
  platforms: ["native"],
  packageName: "@stackra/ui",
  exportName: "ThemeStatusBar",
  parts: ["ThemeStatusBar"],
  hero: {},
  // one usage example; the showcase demos come later (a missing demo is reported, never fatal)
  examples: [{ id: "usage", card: true }],
  related: ["free/screen", "free/app-header", "free/navigation-header"],
  tokens: ["color.background"],
  keywords: ["status bar", "theme", "light content", "dark content"],
};
