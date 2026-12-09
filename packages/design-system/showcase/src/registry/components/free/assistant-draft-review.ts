/**
 * Stackra file contract:
 * Purpose: the registry entry of `free/assistant-draft-review` (Assistant draft review).
 * Boundary: data only; its words live in `assets/lang/{en,ar}/showcase.json`, its API in the generated `api/`.
 * Runtime: isomorphic
 * Governing contract: showcase redesign spec (2026-10-27) section 2.1; ADR 0507 (Ask AI: AI slots in the design system).
 */
import type { ComponentEntry } from "#src/types/component-entry.type";

/** The assistant draft review entry of the component registry. */
export const FREE_ASSISTANT_DRAFT_REVIEW: ComponentEntry = {
  slug: "assistant-draft-review",
  tier: "free",
  category: "ai",
  platforms: ["react", "native"],
  packageName: "@stackra/ui",
  exportName: "AssistantDraftReview",
  parts: ["AssistantDraftReview"],
  hero: {},
  examples: [{ id: "review", card: true, platforms: ["react"] }],
  related: ["free/assistant-menu", "free/diff-review"],
  tokens: ["color.surface", "color.separator", "color.assistant-mark"],
  keywords: ["ai", "assistant", "draft", "review", "accept", "diff"],
  status: "new",
};
