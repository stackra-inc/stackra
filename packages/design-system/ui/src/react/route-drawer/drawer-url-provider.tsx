/**
 * Stackra file contract:
 * Purpose: `DrawerUrlProvider`, which hands the drawers addressed by the URL below it the app's address adapter, so
 *          `?step=` and `?layer=` are read from and written to the app's router. Put it once, inside the router.
 * Boundary: a context provider only. With React Router the adapter is a few lines over `useSearchParams` (the
 *           package README shows them); a page with no router passes `useHistoryDrawerUrl()`.
 * Runtime: browser
 * Governing contract: ADR 0317 (decision 2, the route is the state); STA-3051 (a router-agnostic binding that takes read
 *          and write functions).
 */
import type { ReactElement } from "react";

import { DrawerUrlContext } from "#react/route-drawer/drawer-url-context";
import type { DrawerUrlProviderProps } from "#react/route-drawer/drawer-url-provider.props";

/**
 * Gives the drawers below it the app's address.
 *
 * @example
 * <DrawerUrlProvider url={useRouterDrawerUrl()}>
 *   <Outlet />
 * </DrawerUrlProvider>
 */
export function DrawerUrlProvider({ url, children }: DrawerUrlProviderProps): ReactElement {
  return <DrawerUrlContext value={url}>{children}</DrawerUrlContext>;
}
