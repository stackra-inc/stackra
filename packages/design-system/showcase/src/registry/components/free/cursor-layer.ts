/**
 * Stackra file contract:
 * Purpose: the registry entry of `free/cursor-layer` (Live cursors): the CursorLayer and its LiveCursor part.
 * Boundary: data only; its words live in `assets/lang/{en,ar}/showcase.json`, its API in the generated `api/`.
 * Runtime: isomorphic
 * Governing contract: showcase redesign spec (2026-10-27) section 2.1; ADR 0270 (decision 6); ADR 0346 (decision 4);
 *          STA-3422.
 */
import type { ComponentEntry } from "#src/types/component-entry.type";

/** The CursorLayer entry of the component registry. */
export const FREE_CURSOR_LAYER: ComponentEntry = {
  slug: "cursor-layer",
  tier: "free",
  category: "feedback_and_status",
  platforms: ["react", "native"],
  packageName: "@stackra/ui",
  exportName: "CursorLayer",
  parts: ["CursorLayer", "LiveCursor"],
  hero: {},
  examples: [{ id: "canvas", card: true }, { id: "zoom" }],
  related: ["free/presence-bar", "free/avatar-group", "free/schematic"],
  tokens: [
    "color.chart-1",
    "color.chart-2",
    "color.chart-3",
    "color.chart-4",
    "color.chart-5",
    "color.surface",
    "color.foreground",
    "color.muted",
    "motion.fast",
  ],
  keywords: ["live cursors", "cursor", "pointer", "multiplayer", "collaboration", "realtime"],
  status: "new",
};
