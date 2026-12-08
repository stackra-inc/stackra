/**
 * Stackra file contract:
 * Purpose: `DrawerCoverContext`, how a drawer opened over another reports what covers it: the drawer under it hands
 *          its setter down, and the layer above calls it with a `DrawerCover` while open and with `null` as it closes.
 * Boundary: internal to `react/route-drawer`; `OverlayDrawer` provides and reads it. Null under the bottom drawer.
 * Runtime: browser
 * Governing contract: ADR 0305 (one declaration per file); STA-3811 (the strips of the layers below).
 */
import { createContext } from "react";

import type { DrawerCover } from "#react/route-drawer/drawer-cover.type";

/** The setter of the drawer under this one, or null at the bottom of the stack. */
export const DrawerCoverContext = createContext<((cover: DrawerCover | null) => void) | null>(null);
