/**
 * Stackra file contract:
 * Purpose: `DrawerArea`, the region the drawers addressed by the URL stand over. Wrap the app's main area (the page and
 *          a bottom dock) in it: a `RouteDrawer`, `StackedDrawer` or `OverlayDrawer` opened inside then sits over that
 *          area only, 8 px in from its top, bottom and inline end, with the scrim on the area alone, while the rail,
 *          the side panels, the title bar and the status bar around it stay in view and take a pointer. Without one,
 *          drawers stand over the whole window, 8 px from its edges, as before.
 * Boundary: web only: on a phone there is no main area, and below 900 px a drawer is a bottom sheet over the whole
 *           window, area or not. It measures its own box (a ResizeObserver and the window's resize) and hands the
 *           drawers a layer at the overlay root (or inside the container a scoped preview set) that carries the box as
 *           `--drawer-area-*` custom properties. The drawers stay React Aria modals at HeroUI's overlay level, above a
 *           bottom dock and every layer of the page: focus stays in the drawer, and a press outside it closes a drawer
 *           that can be dismissed.
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); ADR 0312 (overlays); STA-3811 (drawers over the main area only, 8 px from
 *          its edges, above the bottom dock).
 */
import { useLayoutEffect, useMemo, useState, type CSSProperties, type ReactElement } from "react";
import { useUNSAFE_PortalContext } from "react-aria";
import { createPortal } from "react-dom";

import { DrawerAreaContext } from "#react/route-drawer/drawer-area-context";
import type { DrawerAreaProps } from "#react/route-drawer/drawer-area.props";

/** The area's distances from the window's edges, in pixels, as the custom properties the drawers read. */
const insetsOf = (box: DOMRect): CSSProperties =>
  ({
    "--drawer-area-top": `${box.top}px`,
    "--drawer-area-right": `${window.innerWidth - box.right}px`,
    "--drawer-area-bottom": `${window.innerHeight - box.bottom}px`,
    "--drawer-area-left": `${box.left}px`,
  }) as CSSProperties;

/**
 * The region drawers addressed by the URL stand over: the main area, between the shell's side parts.
 *
 * @example
 * <main>
 *   <DrawerArea className="flex h-full flex-col">
 *     <Outlet />
 *     <BottomDock />
 *   </DrawerArea>
 * </main>
 */
export function DrawerArea({ children, ...rest }: DrawerAreaProps): ReactElement {
  const [area, setArea] = useState<HTMLDivElement | null>(null);
  const [layer, setLayer] = useState<HTMLDivElement | null>(null);
  const [insets, setInsets] = useState<CSSProperties | undefined>(undefined);
  // A scoped preview's own overlay container, so the drawers keep its theme, direction and language.
  const outer = useUNSAFE_PortalContext().getContainer?.() ?? null;
  // Measured before paint, and again whenever the area or the window changes size.
  useLayoutEffect(() => {
    if (area === null) return undefined;
    const measure = (): void => setInsets(insetsOf(area.getBoundingClientRect()));
    measure();
    const observer =
      typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(measure);
    observer?.observe(area);
    window.addEventListener("resize", measure);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [area]);
  const value = useMemo(() => ({ layer }), [layer]);
  return (
    <div {...rest} ref={setArea} data-slot="drawer-area">
      <DrawerAreaContext value={value}>{children}</DrawerAreaContext>
      {/* After mount only, so a server render and its hydration draw the same tree. */}
      {area === null
        ? null
        : createPortal(
            <div ref={setLayer} data-slot="drawer-area-layer" style={insets} />,
            outer ?? area.ownerDocument.body,
          )}
    </div>
  );
}
