/**
 * Stackra file contract:
 * Purpose: the registry entry of `free/side-panel` (SidePanel).
 * Boundary: data only; its words live in `assets/lang/{en,ar}/showcase.json`, its API in the generated `api/`.
 * Runtime: isomorphic
 * Governing contract: showcase redesign spec (2026-10-27) section 2.1; owner request 2026-10-29 (STA-1371); STA-3297 (the native SidePanel exists, so the entry is on both platforms).
 */
import type { ComponentEntry } from "#src/types/component-entry.type";

/** The SidePanel entry of the component registry. */
export const FREE_SIDE_PANEL: ComponentEntry = {
  slug: "side-panel",
  tier: "free",
  category: "navigation",
  platforms: ["react", "native"],
  packageName: "@stackra/ui",
  exportName: "SidePanel",
  parts: [
    "SidePanel",
    "SidePanel.Inset",
    "SidePanel.Panel",
    "SidePanel.Header",
    "SidePanel.Body",
    "SidePanel.Footer",
    "SidePanel.Handle",
    "SidePanel.Launcher",
  ],
  hero: {},
  examples: [
    // the native SidePanel ships (src/native/side-panel) but has no mobile demo yet, so the examples stay web
    { id: "assistant", card: true, platforms: ["react"] },
    { id: "inspector", platforms: ["react"] },
    { id: "split", platforms: ["react"] },
    { id: "resizable", platforms: ["react"] },
    { id: "expandable", platforms: ["react"] },
    { id: "controlled", platforms: ["react"] },
    { id: "arabic", platforms: ["react"] },
  ],
  related: ["free/sidebar", "free/drawer", "free/app-shell"],
  tokens: ["color.surface", "radius.container", "motion.duration"],
  keywords: ["aside", "inspector", "assistant", "push", "resize", "split view"],
};
