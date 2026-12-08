/**
 * Stackra file contract:
 * Purpose: `RouteDrawer`, the route binding: a drawer whose open state is a route. Render it as the element of a child
 *          route; it mounts closed and opens once no overlay is moving, so the entry plays on a link and on a reload
 *          alike, and after a close (Close, Escape, a press outside, ⌘[, or `useDrawerLayer().forceClose()` after a
 *          save) its exit plays and `onClose` leaves the route. Back unmounts it with the route. Its step and stacked
 *          layers live in the address through the `DrawerUrlProvider` (`useDrawerStep`, `StackedDrawer`).
 * Boundary: router-free: the app's router mounts it, and `onClose` and the `DrawerUrl` adapter are the app's. A route
 *           drawer rendered inside another drawer's content (a child route in its body) is a layer over it.
 * Runtime: browser
 * Governing contract: ADR 0317 (decisions 2 and 9; 2026-10-28 amendment, stacked overlays); STA-3051 (the route is the
 *          drawer, a link opens it, Back closes it).
 */
import { useEffect, useState, type ReactElement } from "react";

import { OVERLAY_GATE } from "#core/constants/overlay-gate.constant";
import { OverlayDrawer } from "#react/route-drawer/overlay-drawer";
import type { RouteDrawerProps } from "#react/route-drawer/route-drawer.props";

/**
 * A drawer that is a route: open while the route matches, closed by leaving it.
 *
 * @example
 * <Route path="invoices/:id" element={
 *   <RouteDrawer kind="invoice" size="standard" onClose={() => navigate("..", { replace: true })}>
 *     <InvoiceDrawer />
 *   </RouteDrawer>
 * } />
 */
export function RouteDrawer({ onClose, ...rest }: RouteDrawerProps): ReactElement | null {
  const [isOpen, setIsOpen] = useState(false);
  // Mounted closed, then opened: the entry plays even on a reload, and never while another overlay still moves.
  useEffect(() => {
    let isMounted = true;
    void OVERLAY_GATE.whenIdle().then(() => {
      if (isMounted) setIsOpen(true);
    });
    return () => {
      isMounted = false;
    };
  }, []);
  return (
    <OverlayDrawer
      {...rest}
      isOpen={isOpen}
      onOpenChange={(next) => {
        if (!next) setIsOpen(false);
      }}
      onExited={onClose}
    />
  );
}
