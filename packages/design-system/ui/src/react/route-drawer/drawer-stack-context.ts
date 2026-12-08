/**
 * Stackra file contract:
 * Purpose: `DrawerStackContext`, the stacked layers of the nearest drawer: each `OverlayDrawer` hosts one, and a
 *          `StackedDrawer` inside it registers there by id.
 * Boundary: the context object only; null outside every drawer addressed by the URL.
 * Runtime: browser
 * Governing contract: ADR 0305 (one declaration per file); STA-3051.
 */
import { createContext } from "react";

import type { DrawerStack } from "#react/route-drawer/drawer-stack.type";

/** The nearest drawer's stacked layers, or null outside one. */
export const DrawerStackContext = createContext<DrawerStack | null>(null);
