/**
 * Stackra file contract:
 * Purpose: the registry entry of `free/assistant-button` (Assistant button).
 * Boundary: data only; its words live in `assets/lang/{en,ar}/showcase.json`, its API in the generated `api/`.
 * Runtime: isomorphic
 * Governing contract: showcase redesign spec (2026-10-27) section 2.1; ADR 0507 (Ask AI: AI slots in the design system).
 */
import type { ComponentEntry } from "#src/types/component-entry.type";

/** The assistant button entry of the component registry. */
export const FREE_ASSISTANT_BUTTON: ComponentEntry = {
  slug: "assistant-button",
  tier: "free",
  category: "ai",
  platforms: ["react", "native"],
  packageName: "@stackra/ui",
  exportName: "AssistantButton",
  parts: ["AssistantButton"],
  hero: {},
  examples: [{ id: "states", card: true, platforms: ["react"] }],
  related: ["free/assistant-menu", "free/button"],
  tokens: [
    "color.assistant-glow-start",
    "color.assistant-glow-mid",
    "color.assistant-glow-end",
    "color.assistant-shimmer",
  ],
  keywords: ["ai", "assistant", "ask assistant", "assistant", "glow", "button"],
  status: "new",
};
