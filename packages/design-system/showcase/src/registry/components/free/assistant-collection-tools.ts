/**
 * Stackra file contract:
 * Purpose: the registry entry of `free/assistant-collection-tools` (Assistant collection tools).
 * Boundary: data only; its words live in `assets/lang/{en,ar}/showcase.json`, its API in the generated `api/`.
 * Runtime: isomorphic
 * Governing contract: showcase redesign spec (2026-10-27) section 2.1; ADR 0507 (Ask AI: AI slots in the design system).
 */
import type { ComponentEntry } from "#src/types/component-entry.type";

/** The assistant collection tools entry of the component registry. */
export const FREE_ASSISTANT_COLLECTION_TOOLS: ComponentEntry = {
  slug: "assistant-collection-tools",
  tier: "free",
  category: "ai",
  platforms: ["react"],
  packageName: "@stackra/ui",
  exportName: "AssistantCollectionTools",
  parts: ["AssistantCollectionTools"],
  hero: {},
  examples: [{ id: "orders", card: true }],
  related: ["free/data-table", "free/data-view"],
  tokens: ["color.assistant-glow-mid", "color.surface"],
  keywords: ["ai", "assistant", "table", "summarise", "fill column", "filter in words"],
  status: "new",
};
