/**
 * Stackra file contract:
 * Purpose: the registry entry of `free/success-state` (SuccessState).
 * Boundary: data only; its words live in `assets/lang/{en,ar}/showcase.json`, its API in the generated `api/`.
 * Runtime: isomorphic
 * Governing contract: showcase redesign spec (2026-10-27) section 2.1; STA-3747 (plan S4, owner approval 2026-12-08).
 */
import type { ComponentEntry } from "#src/types/component-entry.type";

/** The SuccessState entry of the component registry. */
export const FREE_SUCCESS_STATE: ComponentEntry = {
  slug: "success-state",
  tier: "free",
  category: "feedback_and_status",
  platforms: ["react", "native"],
  packageName: "@stackra/ui",
  exportName: "SuccessState",
  parts: ["SuccessState"],
  hero: {},
  examples: [
    { id: "import", card: true },
    { id: "failures", platforms: ["react"] },
    { id: "arabic", platforms: ["react"] },
  ],
  related: ["free/result", "free/stepper", "free/drawer"],
  tokens: ["font.tabular"],
  keywords: ["success", "done", "last step", "wizard", "import result", "counts", "countdown"],
  status: "new",
};
