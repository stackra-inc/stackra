/**
 * Stackra file contract:
 * Purpose: the registry entry of `free/field-error` (FieldError).
 * Boundary: data only; its words live in `assets/lang/{en,ar}/showcase.json`, its API in the generated `api/`.
 * Runtime: isomorphic
 * Governing contract: showcase redesign spec (2026-10-27) section 2.1; STA-3297 (every exported component has
 *                     an entry, so the catalogue shipped in @stackra/ui covers it).
 */
import type { ComponentEntry } from "#src/types/component-entry.type";

/** The FieldError entry of the component registry. */
export const FREE_FIELD_ERROR: ComponentEntry = {
  slug: "field-error",
  tier: "free",
  category: "inputs_and_forms",
  platforms: ["react", "native"],
  packageName: "@stackra/ui",
  exportName: "FieldError",
  parts: ["FieldError"],
  hero: {},
  // one usage example; the showcase demos come later (a missing demo is reported, never fatal)
  examples: [{ id: "usage", card: true }],
  related: ["free/label", "free/description", "free/form-error-summary"],
  tokens: ["color.danger"],
  keywords: ["error message", "validation", "invalid"],
};
