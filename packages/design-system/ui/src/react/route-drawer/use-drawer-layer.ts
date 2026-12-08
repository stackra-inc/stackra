/**
 * Stackra file contract:
 * Purpose: `useDrawerLayer()`, the layer the calling component sits in (`RouteDrawer`, `StackedDrawer` or
 *          `OverlayDrawer`): close it, mark it as holding unsaved edits, or read its depth, size and form.
 * Boundary: reads the context; throws a developer error outside a drawer, because a form that cannot report its
 *           edits would lose them silently.
 * Runtime: browser
 * Governing contract: ADR 0305 (one declaration per file); STA-3051 (unsaved edits ask inside the drawer).
 */
import { use } from "react";

import { RouteDrawerLayerContext } from "#react/route-drawer/route-drawer-layer-context";
import type { RouteDrawerLayer } from "#react/route-drawer/route-drawer-layer.type";

// Developer text, read in the console only, so it stays English (ADR 0080 translates what users see).
const OUTSIDE =
  "useDrawerLayer must be called inside a RouteDrawer, StackedDrawer or OverlayDrawer.";

/**
 * The drawer layer around the caller.
 *
 * @example
 * const layer = useDrawerLayer();
 * useEffect(() => layer.setDirty(form.isDirty), [layer, form.isDirty]);
 */
export function useDrawerLayer(): RouteDrawerLayer {
  const layer = use(RouteDrawerLayerContext);
  if (layer === null) throw new Error(OUTSIDE);
  return layer;
}
