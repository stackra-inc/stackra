/**
 * Stackra file contract:
 * Purpose: the registry entry of `free/chart-crosshair` (ChartCrosshair).
 * Boundary: data only; its words live in `assets/lang/{en,ar}/showcase.json`, its API in the generated `api/`.
 * Runtime: isomorphic
 * Governing contract: showcase redesign spec (2026-10-27) section 2.1; STA-3297 (every exported component has
 *                     an entry, so the catalogue shipped in @stackra/ui covers it).
 */
import type { ComponentEntry } from "#src/types/component-entry.type";

/** The ChartCrosshair entry of the component registry. */
export const FREE_CHART_CROSSHAIR: ComponentEntry = {
  slug: "chart-crosshair",
  tier: "free",
  category: "charts",
  platforms: ["native"],
  packageName: "@stackra/ui",
  exportName: "ChartCrosshair",
  parts: ["ChartCrosshair"],
  hero: {},
  // one usage example; the showcase demos come later (a missing demo is reported, never fatal)
  examples: [{ id: "usage", card: true }],
  related: ["free/chart-tooltip", "free/line-chart", "free/bar-chart"],
  tokens: ["color.muted", "color.surface"],
  keywords: ["scrub", "crosshair", "touch", "indicator"],
};
