/**
 * Stackra file contract:
 * Purpose: `TARGET_RUNTIMES`, the `stackra.runtimes` each app build target adds to a new member: the website and the
 *          installable web app run in the browser, the desktop app also runs its Electron main process on node, and
 *          the iOS and Android apps on react-native (`stackra new app:* --targets`, STA-3664).
 * Boundary: data only; `scaffold` adds them to the kind's own runtimes, in the contract header's order.
 * Runtime: node
 * Governing contract: ADR 0249 (one app, web, PWA and desktop targets); ADR 0295 (decision 2: `targets`); ADR 0453
 *                     (decision 11: `stackra.runtimes`).
 */
import { Target } from "@stackra/contracts";

/** Build target to the runtimes it runs on. */
export const TARGET_RUNTIMES: Readonly<Record<string, readonly string[]>> = Object.freeze({
  [Target.Web]: ["browser"],
  [Target.Pwa]: ["browser"],
  // The renderer in the browser, the main process on node (ADR 0058).
  [Target.Desktop]: ["node", "browser"],
  [Target.Ios]: ["react-native"],
  [Target.Android]: ["react-native"],
});
