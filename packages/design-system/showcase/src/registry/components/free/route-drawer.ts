/**
 * Stackra file contract:
 * Purpose: the registry entry of `free/route-drawer` (Route drawer): the drawers addressed by the URL, `RouteDrawer`,
 *          `StackedDrawer`, `OverlayDrawer` and the `ResourceDrawer` layout (STA-3051).
 * Boundary: data only; its words live in `assets/lang/{en,ar}/showcase.json`, its API in the generated `api/`.
 * Runtime: isomorphic
 * Governing contract: showcase redesign spec (2026-10-27) section 2.1; STA-3051.
 */
import type { ComponentEntry } from "#src/types/component-entry.type";

/** The Route drawer entry of the component registry. */
export const FREE_ROUTE_DRAWER: ComponentEntry = {
  slug: "route-drawer",
  tier: "free",
  category: "overlays",
  platforms: ["react"],
  packageName: "@stackra/ui",
  exportName: "RouteDrawer",
  parts: ["RouteDrawer", "StackedDrawer", "OverlayDrawer", "ResourceDrawer", "DrawerUrlProvider"],
  hero: {},
  examples: [
    { id: "basic", card: true },
    { id: "route" },
    { id: "stacked" },
    { id: "unsaved" },
    { id: "preview" },
  ],
  related: ["free/drawer", "free/sheet", "free/route-overlay"],
  tokens: ["color.overlay", "radius.base", "shadow.overlay"],
  keywords: ["route", "url", "address", "drawer", "stacked drawer", "steps", "resize", "preview"],
};
