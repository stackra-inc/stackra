/**
 * Stackra file contract:
 * Purpose: the registry entry of `free/field` (Field).
 * Boundary: data only; its words live in `assets/lang/{en,ar}/showcase.json`, its API in the generated `api/`.
 * Runtime: isomorphic
 * Governing contract: showcase redesign spec (2026-10-27) section 2.1; STA-3297 (every exported component has
 *                     an entry, so the catalogue shipped in @stackra/ui covers it).
 */
import type { ComponentEntry } from "#src/types/component-entry.type";

/** The Field entry of the component registry. */
export const FREE_FIELD: ComponentEntry = {
  slug: "field",
  tier: "free",
  category: "inputs_and_forms",
  platforms: ["react", "native"],
  packageName: "@stackra/ui",
  exportName: "Field",
  parts: ["Field", "Field.ComboBox", "Field.Select", "Field.Setting"],
  hero: {},
  // one usage example; the showcase demos come later (a missing demo is reported, never fatal)
  examples: [{ id: "usage", card: true }],
  related: ["free/form", "free/form-field", "free/text-field"],
  tokens: ["color.field"],
  keywords: ["bound field", "form", "react-hook-form", "name"],
};
