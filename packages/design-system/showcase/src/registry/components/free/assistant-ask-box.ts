/**
 * Stackra file contract:
 * Purpose: the registry entry of `free/assistant-ask-box` (Assistant ask box).
 * Boundary: data only; its words live in `assets/lang/{en,ar}/showcase.json`, its API in the generated `api/`.
 * Runtime: isomorphic
 * Governing contract: showcase redesign spec (2026-10-27) section 2.1; ADR 0507 (Ask AI: AI slots in the design system).
 */
import type { ComponentEntry } from "#src/types/component-entry.type";

/** The assistant ask box entry of the component registry. */
export const FREE_ASSISTANT_ASK_BOX: ComponentEntry = {
  slug: "assistant-ask-box",
  tier: "free",
  category: "ai",
  platforms: ["react", "native"],
  packageName: "@stackra/ui",
  exportName: "AssistantAskBox",
  parts: ["AssistantAskBox"],
  hero: {},
  examples: [{ id: "dates", card: true, platforms: ["react"] }],
  related: ["free/filter-bar", "free/date-picker"],
  tokens: ["color.assistant-glow-mid", "color.assistant-name"],
  keywords: ["ai", "assistant", "natural language", "ask in words", "proposal"],
  status: "new",
};
