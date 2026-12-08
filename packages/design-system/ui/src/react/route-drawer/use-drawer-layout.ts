/**
 * Stackra file contract:
 * Purpose: `useDrawerLayout()`, the form a drawer takes in the window now (`wide`, `side`, `sheet` or `phone`), kept
 *          current as the window resizes; a re-render happens only when the width crosses 1024, 900 or 640 px.
 * Boundary: internal to `react/route-drawer`. On the server it reports `side`; a drawer opens only after the page has
 *           loaded, so the client's first open already reads the real width.
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); STA-3051 (a bottom sheet below 900 px, a full-screen form below 640 px).
 */
import { useSyncExternalStore } from "react";

import { drawerLayoutOf } from "#core/functions/drawer-layout-of.function";
import type { DrawerLayout } from "#core/types/drawer-layout.type";

const subscribe = (onChange: () => void): (() => void) => {
  window.addEventListener("resize", onChange);
  return () => window.removeEventListener("resize", onChange);
};

const current = (): DrawerLayout => drawerLayoutOf(window.innerWidth);

const onServer = (): DrawerLayout => "side";

/** The drawer's form in the window now. */
export function useDrawerLayout(): DrawerLayout {
  return useSyncExternalStore(subscribe, current, onServer);
}
