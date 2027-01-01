/**
 * Stackra file contract:
 * Purpose: the registry entry of `free/settings-page` (Settings page): the full-page settings frame of one scope, with
 *          grouped side menu, danger zone, switcher and search slots, header actions, deep-linkable sections and a
 *          save bar that guards leaving.
 * Boundary: data only; its words live in `assets/lang/{en,ar}/showcase.json`, its API in the generated `api/`.
 * Runtime: isomorphic
 * Governing contract: showcase redesign spec (2026-10-27) section 2.1; STA-3855.
 */
import type { ComponentEntry } from "#src/types/component-entry.type";

/** The Settings page entry of the component registry. */
export const FREE_SETTINGS_PAGE: ComponentEntry = {
  slug: "settings-page",
  tier: "free",
  category: "layout",
  platforms: ["react", "native"],
  packageName: "@stackra/ui",
  exportName: "SettingsPage",
  parts: ["SettingsPage"],
  hero: {},
  examples: [
    { id: "project-settings", card: true, platforms: ["react"] },
    { id: "arabic", platforms: ["react"] },
  ],
  related: ["free/save-bar", "free/leave-confirmation", "free/navigation-list"],
  tokens: ["color.danger", "color.surface", "spacing.page"],
  keywords: ["settings", "preferences", "project settings", "danger zone", "save bar", "unsaved"],
};
