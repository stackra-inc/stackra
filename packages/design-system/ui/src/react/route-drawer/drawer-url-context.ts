/**
 * Stackra file contract:
 * Purpose: `DrawerUrlContext`, the `DrawerUrl` adapter `DrawerUrlProvider` hands the drawers below it.
 * Boundary: the context object only; null outside a provider, where the step and the stacked layers live in the
 *           drawer's own state and have no address.
 * Runtime: browser
 * Governing contract: ADR 0305 (one declaration per file); STA-3051.
 */
import { createContext } from "react";

import type { DrawerUrl } from "#react/route-drawer/drawer-url.type";

/** The address adapter, or null when the app gave none. */
export const DrawerUrlContext = createContext<DrawerUrl | null>(null);
