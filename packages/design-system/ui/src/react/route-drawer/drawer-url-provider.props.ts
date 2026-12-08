/**
 * Stackra file contract:
 * Purpose: `DrawerUrlProviderProps`, the props of `DrawerUrlProvider`: the address adapter and the tree it serves.
 * Boundary: types only.
 * Runtime: browser
 * Governing contract: ADR 0305 (one declaration per file); STA-3051.
 */
import type { ReactNode } from "react";

import type { DrawerUrl } from "#react/route-drawer/drawer-url.type";

/** Props of `DrawerUrlProvider`. */
export interface DrawerUrlProviderProps {
  /** The adapter over the app's router, or `useHistoryDrawerUrl()` on a page with none. */
  readonly url: DrawerUrl;
  /** The tree whose drawers keep their step and stacked layers in the address. */
  readonly children?: ReactNode;
}
