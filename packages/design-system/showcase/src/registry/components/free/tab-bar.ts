/**
 * Stackra file contract:
 * Purpose: the registry entry of `free/tab-bar` (Tab bar).
 * Boundary: data only; its words live in `assets/lang/{en,ar}/showcase.json`, its API in the generated `api/`.
 * Runtime: isomorphic
 * Governing contract: showcase redesign spec (2026-10-27) section 2.1; STA-1371 (wave A, owner request 2026-10-29);
 *          STA-3125.
 */
import type { ComponentEntry } from "#src/types/component-entry.type";

/** The Tab bar entry of the component registry. */
export const FREE_TAB_BAR: ComponentEntry = {
  slug: "tab-bar",
  tier: "free",
  category: "navigation",
  platforms: ["react", "native"],
  packageName: "@stackra/ui",
  exportName: "TabBar",
  parts: ["TabBar"],
  hero: {},
  examples: [
    { id: "main", card: true },
    { id: "three", platforms: ["react"] },
    { id: "fixed", platforms: ["react"] },
    { id: "docked", platforms: ["react"] },
    { id: "arabic", platforms: ["react"] },
  ],
  related: ["free/sidebar", "free/tabs", "free/navigation-list"],
  tokens: [
    "color.accent-soft",
    "color.accent-soft-foreground",
    "color.danger",
    "color.separator",
    "radius.full",
  ],
  keywords: ["tab bar", "bottom navigation", "bottom tabs", "mobile nav", "badges", "pill"],
  status: "new",
};
