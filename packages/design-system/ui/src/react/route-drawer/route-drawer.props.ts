/**
 * Stackra file contract:
 * Purpose: `RouteDrawerProps`, the props of `RouteDrawer`: the overlay base's props without the open state, which is
 *          the route, plus `onClose`, where the app leaves the route once the exit animation has played.
 * Boundary: types only.
 * Runtime: browser
 * Governing contract: ADR 0305 (one declaration per file); ADR 0317 (decision 2, the route is the state); STA-3051.
 */
import type { OverlayDrawerProps } from "#react/route-drawer/overlay-drawer.props";

/** Props of `RouteDrawer`. */
export type RouteDrawerProps = Omit<OverlayDrawerProps, "isOpen" | "onOpenChange" | "onExited"> & {
  /**
   * Called after the drawer has closed and its exit animation has played: navigate to the route under it here,
   * replacing the entry (`navigate("..", { replace: true })`), so Back does not reopen what was just closed.
   */
  readonly onClose: () => void;
};
