/**
 * Stackra file contract:
 * Purpose: the registry entry of `free/store-account-connection` (Store account connection).
 * Boundary: data only; its words live in `assets/lang/{en,ar}/showcase.json`, its API in the generated `api/`.
 * Runtime: isomorphic
 * Governing contract: showcase redesign spec (2026-10-27) section 2.1; ADR 0439 (decision 8); STA-3666.
 */
import type { ComponentEntry } from "#src/types/component-entry.type";

/** The Store account connection entry of the component registry. */
export const FREE_STORE_ACCOUNT_CONNECTION: ComponentEntry = {
  slug: "store-account-connection",
  tier: "free",
  category: "data_display",
  platforms: ["react", "native"],
  packageName: "@stackra/ui",
  exportName: "StoreAccountConnection",
  parts: ["StoreAccountConnection"],
  hero: {},
  examples: [{ id: "invited", card: true }, { id: "verified" }],
  related: ["free/account-connection", "free/copy-button", "free/status-badge"],
  tokens: ["color.surface", "radius.base", "color.border"],
  keywords: ["app store", "google play", "invite", "publishing", "white label"],
};
