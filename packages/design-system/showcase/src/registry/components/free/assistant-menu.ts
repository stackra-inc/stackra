/**
 * Stackra file contract:
 * Purpose: the registry entry of `free/assistant-menu` (Assistant menu).
 * Boundary: data only; its words live in `assets/lang/{en,ar}/showcase.json`, its API in the generated `api/`.
 * Runtime: isomorphic
 * Governing contract: showcase redesign spec (2026-10-27) section 2.1; ADR 0507 (Ask AI: AI slots in the design system).
 */
import type { ComponentEntry } from "#src/types/component-entry.type";

/** The assistant menu entry of the component registry. */
export const FREE_ASSISTANT_MENU: ComponentEntry = {
  slug: "assistant-menu",
  tier: "free",
  category: "ai",
  platforms: ["react", "native"],
  packageName: "@stackra/ui",
  exportName: "AssistantMenu",
  parts: ["AssistantMenu"],
  hero: {},
  examples: [{ id: "actions", card: true, platforms: ["react"] }],
  related: ["free/assistant-button", "free/assistant-draft-review"],
  tokens: ["color.assistant-mark", "color.overlay"],
  keywords: ["ai", "assistant", "rewrite", "translate", "tone", "grammar"],
  status: "new",
};
