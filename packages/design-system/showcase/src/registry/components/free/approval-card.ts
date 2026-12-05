/**
 * Stackra file contract:
 * Purpose: the registry entry of `free/approval-card` (ApprovalCard).
 * Boundary: data only; its words live in `assets/lang/{en,ar}/showcase.json`, its API in the generated `api/`.
 * Runtime: isomorphic
 * Governing contract: showcase redesign spec (2026-10-27) section 2.1; STA-3297 (every exported component has
 *                     an entry, so the catalogue shipped in @stackra/ui covers it).
 */
import type { ComponentEntry } from "#src/types/component-entry.type";

/** The ApprovalCard entry of the component registry. */
export const FREE_APPROVAL_CARD: ComponentEntry = {
  slug: "approval-card",
  tier: "free",
  category: "ai",
  platforms: ["react", "native"],
  packageName: "@stackra/ui",
  exportName: "ApprovalCard",
  parts: ["ApprovalCard"],
  hero: {},
  // one usage example; the showcase demos come later (a missing demo is reported, never fatal). The phone card
  // (src/native/approval-card) ships with this entry, STA-3297 ask 4.
  examples: [{ id: "usage", card: true }],
  related: ["free/tamo-draft-review", "free/chat-message", "free/tamo-launcher"],
  tokens: ["color.warning", "color.surface"],
  keywords: ["approve", "deny", "tool call", "human in the loop", "permission"],
};
