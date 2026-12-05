/**
 * Stackra file contract:
 * Purpose: the registry entry of `free/skeleton-group` (SkeletonGroup).
 * Boundary: data only; its words live in `assets/lang/{en,ar}/showcase.json`, its API in the generated `api/`.
 * Runtime: isomorphic
 * Governing contract: showcase redesign spec (2026-10-27) section 2.1; STA-3297 (every exported component has
 *                     an entry, so the catalogue shipped in @stackra/ui covers it).
 */
import type { ComponentEntry } from "#src/types/component-entry.type";

/** The SkeletonGroup entry of the component registry. */
export const FREE_SKELETON_GROUP: ComponentEntry = {
  slug: "skeleton-group",
  tier: "free",
  category: "feedback_and_status",
  platforms: ["react", "native"],
  packageName: "@stackra/ui",
  exportName: "SkeletonGroup",
  parts: ["SkeletonGroup"],
  hero: {},
  // one usage example; the showcase demos come later (a missing demo is reported, never fatal)
  examples: [{ id: "usage", card: true }],
  related: ["free/skeleton", "free/page-skeleton", "free/loading-overlay"],
  tokens: ["color.default"],
  keywords: ["loading", "placeholder", "shimmer"],
};
