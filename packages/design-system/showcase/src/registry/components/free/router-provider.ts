/**
 * Stackra file contract:
 * Purpose: the registry entry of `free/router-provider` (RouterProvider).
 * Boundary: data only; its words live in `assets/lang/{en,ar}/showcase.json`, its API in the generated `api/`.
 * Runtime: isomorphic
 * Governing contract: showcase redesign spec (2026-10-27) section 2.1; STA-3297 (every exported component has
 *                     an entry, so the catalogue shipped in @stackra/ui covers it).
 */
import type { ComponentEntry } from "#src/types/component-entry.type";

/** The RouterProvider entry of the component registry. */
export const FREE_ROUTER_PROVIDER: ComponentEntry = {
  slug: "router-provider",
  tier: "free",
  category: "navigation",
  platforms: ["react", "native"],
  packageName: "@stackra/ui",
  exportName: "RouterProvider",
  parts: ["RouterProvider"],
  hero: {},
  // one usage example; the showcase demos come later (a missing demo is reported, never fatal)
  examples: [{ id: "usage", card: true }],
  related: ["free/link", "free/navigation-list", "free/tab-bar"],
  tokens: [],
  keywords: ["router", "navigation", "link", "navigate"],
};
