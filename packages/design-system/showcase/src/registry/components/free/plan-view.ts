/**
 * Stackra file contract:
 * Purpose: the registry entry of `free/plan-view` (PlanView).
 * Boundary: data only; its words live in `assets/lang/{en,ar}/showcase.json`, its API in the generated `api/`.
 * Runtime: isomorphic
 * Governing contract: showcase redesign spec (2026-10-27) section 2.1; ADR 0538 (decision 44).
 */
import type { ComponentEntry } from "#src/types/component-entry.type";

/** The PlanView entry of the component registry. */
export const FREE_PLAN_VIEW: ComponentEntry = {
  slug: "plan-view",
  tier: "free",
  category: "ai",
  platforms: ["react"],
  packageName: "@stackra/ui",
  exportName: "PlanView",
  parts: ["PlanView"],
  // HeroUI has no assistant part of this kind; it is built from the kit's own parts.
  hero: {},
  examples: [{ id: "basics", card: true }],
  related: ["free/stepper", "free/tool-call-card", "free/timeline"],
  tokens: ["color.surface", "color.muted"],
  keywords: ["ai", "plan", "steps", "agent", "progress"],
  status: "new",
};
