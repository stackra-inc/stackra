/**
 * Stackra file contract:
 * Purpose: `RouteDrawerLayerContext`, the nearest drawer layer: `OverlayDrawer` provides it to its content, so a
 *          drawer opened inside it knows its depth and its content can close it or mark it as holding edits.
 * Boundary: the context object only; null outside every drawer addressed by the URL.
 * Runtime: browser
 * Governing contract: ADR 0305 (one declaration per file); STA-3051.
 */
import { createContext } from "react";

import type { RouteDrawerLayer } from "#react/route-drawer/route-drawer-layer.type";

/** The nearest drawer layer, or null outside one. */
export const RouteDrawerLayerContext = createContext<RouteDrawerLayer | null>(null);
