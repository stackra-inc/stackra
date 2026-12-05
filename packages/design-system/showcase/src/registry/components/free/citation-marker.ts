/**
 * Stackra file contract:
 * Purpose: the registry entry of `free/citation-marker` (CitationMarker and NoSourceMarker).
 * Boundary: data only; its words live in `assets/lang/{en,ar}/showcase.json`, its API in the generated `api/`.
 * Runtime: isomorphic
 * Governing contract: showcase redesign spec (2026-10-27) section 2.1; ADR 0538 (decision 44).
 */
import type { ComponentEntry } from "#src/types/component-entry.type";

/** The CitationMarker entry of the component registry. */
export const FREE_CITATION_MARKER: ComponentEntry = {
  slug: "citation-marker",
  tier: "free",
  category: "ai",
  platforms: ["react"],
  packageName: "@stackra/ui",
  exportName: "CitationMarker",
  parts: ["CitationMarker", "NoSourceMarker"],
  // HeroUI has no assistant part of this kind; it is built from the kit's own parts.
  hero: {},
  examples: [{ id: "basics", card: true }],
  related: ["free/sources", "free/chat-message", "free/scope-line"],
  tokens: ["color.surface", "color.muted"],
  keywords: ["ai", "citation", "source", "footnote", "grounding"],
  status: "new",
};
