/**
 * Stackra file contract:
 * Purpose: the registry entry of `free/requirements-center` (Requirements Center): the store requirements checklist,
 *          its steps drawer, attest form, support button and status chip.
 * Boundary: data only; its words live in `assets/lang/{en,ar}/showcase.json`, its API in the generated `api/`.
 * Runtime: isomorphic
 * Governing contract: showcase redesign spec (2026-10-27) section 2.1; ADR 0545; STA-3735.
 */
import type { ComponentEntry } from "#src/types/component-entry.type";

/** The RequirementsCenter entry of the component registry. */
export const FREE_REQUIREMENTS_CENTER: ComponentEntry = {
  slug: "requirements-center",
  tier: "free",
  category: "feedback_and_status",
  platforms: ["react", "native"],
  packageName: "@stackra/ui",
  exportName: "RequirementsCenter",
  parts: [
    "RequirementsCenter",
    "RequirementsChecklist",
    "RequirementStepsDrawer",
    "RequirementAttestForm",
    "ContactSupportButton",
    "RequirementStatusChip",
  ],
  hero: {},
  examples: [{ id: "publish", card: true }, { id: "statuses" }],
  related: ["free/setup-guide", "free/drawer", "free/status-badge"],
  tokens: ["color.success", "color.warning", "color.accent", "color.core", "radius.base"],
  keywords: [
    "requirements",
    "checklist",
    "app store",
    "google play",
    "publishing",
    "white label",
    "attestation",
    "support",
  ],
  status: "new",
};
