/**
 * Stackra file contract:
 * Purpose: the registry entry of `free/reveal` (Reveal).
 * Boundary: data only; its words live in `assets/lang/{en,ar}/showcase.json`, its API in the generated `api/`.
 * Runtime: isomorphic
 * Governing contract: showcase redesign spec (2026-10-27) section 2.1; STA-3297 (the web Reveal exists, so the entry is on both platforms).
 */
import type { ComponentEntry } from "#src/types/component-entry.type";

/** The Reveal entry of the component registry. */
export const FREE_REVEAL: ComponentEntry = {
  slug: "reveal",
  tier: "free",
  category: "foundations",
  platforms: ["react", "native"],
  packageName: "@stackra/ui",
  exportName: "Reveal",
  parts: ["Reveal"],
  hero: {},
  // the web Reveal ships (src/react/reveal) but has no playground demo yet, so the examples stay native
  examples: [
    { id: "single", card: true, platforms: ["native"] },
    { id: "stagger", platforms: ["native"] },
    { id: "off", platforms: ["native"] },
    { id: "inside", platforms: ["native"] },
  ],
  related: ["free/icon", "free/typography", "free/foundations"],
  tokens: ["color.accent", "color.background", "radius.base", "motion.duration"],
  keywords: ["animation", "entrance", "fade"],
};
