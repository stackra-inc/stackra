/**
 * Stackra file contract:
 * Purpose: the registry entry of `free/tool-call-card` (ToolCallCard).
 * Boundary: data only; its words live in `assets/lang/{en,ar}/showcase.json`, its API in the generated `api/`.
 * Runtime: isomorphic
 * Governing contract: showcase redesign spec (2026-10-27) section 2.1; ADR 0538 (decision 44).
 */
import type { ComponentEntry } from "#src/types/component-entry.type";

/** The ToolCallCard entry of the component registry. */
export const FREE_TOOL_CALL_CARD: ComponentEntry = {
  slug: "tool-call-card",
  tier: "free",
  category: "ai",
  platforms: ["react"],
  packageName: "@stackra/ui",
  exportName: "ToolCallCard",
  parts: ["ToolCallCard"],
  // HeroUI has no assistant part of this kind; it is built from the kit's own parts.
  hero: {},
  examples: [{ id: "basics", card: true }],
  related: ["free/chat-message", "free/property-list", "free/disclosure"],
  tokens: ["color.surface", "color.muted"],
  keywords: ["ai", "tool", "call", "agent", "status", "result"],
  status: "new",
};
