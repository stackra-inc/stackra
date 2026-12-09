/**
 * Stackra file contract:
 * Purpose: `SettingsPageRouting`, how a `SettingsPage` makes each of its sections a link someone can share and the
 *          back button can return to: `hash` (the section is the URL fragment, `#general`, and the page follows the
 *          fragment itself) or `route` (each section is an app route, `/projects/p1/settings/general`, and the app's
 *          router decides which one is current).
 * Boundary: the values only. `hash` needs no router at all; `route` follows the app's router through the nearest
 *           React Aria `RouterProvider` on web and the `RouterProvider` of `./native` on phones (ADR 0303 decision 5).
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); ADR 0303 (decisions 1 and 5: router-free links); STA-3855 (the full-page
 *          project settings, owner ruling 2026-12-09).
 */

/** The ways a SettingsPage links its sections. */
// shortcut: a frozen tuple until @stackra/contracts ships Enum.of (ADR 0128); the modes carry no labels.
export const SettingsPageRouting = Object.freeze(["hash", "route"] as const);

/** One way a SettingsPage links its sections. */
export type SettingsPageRouting = (typeof SettingsPageRouting)[number];
