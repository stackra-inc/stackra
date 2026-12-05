/**
 * Stackra file contract:
 * Purpose: the registry entry of `free/kpi-group` (KpiGroup).
 * Boundary: data only; its words live in `assets/lang/{en,ar}/showcase.json`, its API in the generated `api/`.
 * Runtime: isomorphic
 * Governing contract: showcase redesign spec (2026-10-27) section 2.1; STA-3297 (every exported component has
 *                     an entry, so the catalogue shipped in @stackra/ui covers it).
 */
import type { ComponentEntry } from "#src/types/component-entry.type";

/** The KpiGroup entry of the component registry. */
export const FREE_KPI_GROUP: ComponentEntry = {
  slug: "kpi-group",
  tier: "free",
  category: "data_display",
  platforms: ["react", "native"],
  packageName: "@stackra/ui",
  exportName: "KpiGroup",
  parts: ["KpiGroup"],
  hero: {},
  // one usage example; the showcase demos come later (a missing demo is reported, never fatal)
  examples: [{ id: "usage", card: true }],
  related: ["free/kpi", "free/widget-frame", "free/dashboard-grid"],
  tokens: ["color.surface", "color.separator"],
  keywords: ["kpi band", "metrics", "dashboard"],
};
