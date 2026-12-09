/**
 * Stackra file contract:
 * Purpose: the registry entry of `free/assistant-launcher` (Assistant launcher).
 * Boundary: data only; its words live in `assets/lang/{en,ar}/showcase.json`, its API in the generated `api/`.
 * Runtime: isomorphic
 * Governing contract: showcase redesign spec (2026-10-27) section 2.1; ADR 0507 (Ask AI: AI slots in the design system).
 */
import type { ComponentEntry } from "#src/types/component-entry.type";

/** The assistant launcher entry of the component registry. */
export const FREE_ASSISTANT_LAUNCHER: ComponentEntry = {
  slug: "assistant-launcher",
  tier: "free",
  category: "ai",
  platforms: ["react", "native"],
  packageName: "@stackra/ui",
  exportName: "AssistantLauncher",
  parts: ["AssistantLauncher", "AssistantPanel"],
  hero: {},
  examples: [{ id: "panel", card: true, platforms: ["react"] }],
  related: ["free/command-palette", "free/chat-surface"],
  tokens: ["color.assistant-mark", "color.overlay"],
  keywords: ["ai", "assistant", "assistant", "side panel", "copilot", "shortcut"],
  status: "new",
};
