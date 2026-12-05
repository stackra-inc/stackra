/**
 * Stackra file contract:
 * Purpose: the registry entry of `free/glass` (GlassSurface).
 * Boundary: data only; its words live in `assets/lang/{en,ar}/showcase.json`, its API in the generated `api/`.
 * Runtime: isomorphic
 * Governing contract: showcase redesign spec (2026-10-27) section 2.1; STA-3297 (every exported component has
 *                     an entry, so the catalogue shipped in @stackra/ui covers it).
 */
import type { ComponentEntry } from "#src/types/component-entry.type";

/** The GlassSurface entry of the component registry. */
export const FREE_GLASS: ComponentEntry = {
  slug: "glass",
  tier: "free",
  category: "foundations",
  platforms: ["native"],
  packageName: "@stackra/ui",
  exportName: "GlassSurface",
  parts: ["GlassSurface"],
  hero: {},
  // one usage example; the showcase demos come later (a missing demo is reported, never fatal)
  examples: [{ id: "usage", card: true }],
  related: ["free/surface", "free/card", "free/tab-bar"],
  tokens: ["color.surface", "radius.container"],
  keywords: ["liquid glass", "material", "blur", "backdrop"],
};
