/**
 * Stackra file contract:
 * Purpose: the registry entry of `free/scope-line` (ScopeLine).
 * Boundary: data only; its words live in `assets/lang/{en,ar}/showcase.json`, its API in the generated `api/`.
 * Runtime: isomorphic
 * Governing contract: showcase redesign spec (2026-10-27) section 2.1; ADR 0538 (decision 44).
 */
import type { ComponentEntry } from "#src/types/component-entry.type";

/** The ScopeLine entry of the component registry. */
export const FREE_SCOPE_LINE: ComponentEntry = {
  slug: "scope-line",
  tier: "free",
  category: "ai",
  platforms: ["react"],
  packageName: "@stackra/ui",
  exportName: "ScopeLine",
  parts: ["ScopeLine"],
  // HeroUI has no assistant part of this kind; it is built from the kit's own parts.
  hero: {},
  examples: [{ id: "basics", card: true }],
  related: ["free/tool-call-card", "free/sources", "free/chat-message"],
  tokens: ["color.surface", "color.muted"],
  keywords: ["ai", "scope", "checked", "changed", "transparency"],
  status: "new",
};
