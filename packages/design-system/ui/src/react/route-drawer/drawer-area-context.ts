/**
 * Stackra file contract:
 * Purpose: `DrawerAreaContext`, the layer the drawers inside a `DrawerArea` portal into: an element at the overlay root
 *          that carries the area's distances from the window's edges as custom properties (`--drawer-area-top`,
 *          `--drawer-area-right`, `--drawer-area-bottom`, `--drawer-area-left`), so a side drawer stands over the area
 *          only. `layer` is null for the moment before the area has mounted.
 * Boundary: internal to `react/route-drawer`; `DrawerArea` provides it and `OverlayDrawer` reads it. Null outside an
 *           area, where drawers stand over the whole window.
 * Runtime: browser
 * Governing contract: ADR 0305 (one declaration per file); STA-3811 (drawers over the main area only).
 */
import { createContext } from "react";

/** The drawer area around this point, or null outside one. */
export const DrawerAreaContext = createContext<{ readonly layer: HTMLElement | null } | null>(null);
