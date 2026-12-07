/**
 * Stackra file contract:
 * Purpose: the registry entry of `free/presence-bar` (Presence bar).
 * Boundary: data only; its words live in `assets/lang/{en,ar}/showcase.json`, its API in the generated `api/`.
 * Runtime: isomorphic
 * Governing contract: showcase redesign spec (2026-10-27) section 2.1; ADR 0346 (decision 4); STA-3422.
 */
import type { ComponentEntry } from "#src/types/component-entry.type";

/** The PresenceBar entry of the component registry. */
export const FREE_PRESENCE_BAR: ComponentEntry = {
  slug: "presence-bar",
  tier: "free",
  category: "feedback_and_status",
  platforms: ["react", "native"],
  packageName: "@stackra/ui",
  exportName: "PresenceBar",
  parts: ["PresenceBar"],
  hero: {},
  examples: [{ id: "studio", card: true }, { id: "follow" }],
  related: ["free/cursor-layer", "free/avatar-group", "free/status-indicator"],
  tokens: [
    "color.chart-1",
    "color.chart-2",
    "color.chart-3",
    "color.chart-4",
    "color.chart-5",
    "color.success",
    "color.warning",
    "color.muted",
    "color.background",
    "color.focus",
  ],
  haptics: [{ event: "press", style: "impact" }],
  keywords: ["presence", "collaborators", "who is here", "avatars", "realtime", "multiplayer"],
  status: "new",
};
