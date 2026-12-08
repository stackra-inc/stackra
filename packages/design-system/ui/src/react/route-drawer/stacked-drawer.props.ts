/**
 * Stackra file contract:
 * Purpose: `StackedDrawerProps`, the props of `StackedDrawer`: its id, which `useDrawerStack().open(id)` and the
 *          address (`?layer=`) name it by, and the overlay base's props without the open state, which the stack owns.
 * Boundary: types only.
 * Runtime: browser
 * Governing contract: ADR 0305 (one declaration per file); ADR 0317 (2026-10-28 amendment, stacked overlays); STA-3051.
 */
import type { OverlayDrawerProps } from "#react/route-drawer/overlay-drawer.props";

/** Props of `StackedDrawer`. */
export type StackedDrawerProps = Omit<OverlayDrawerProps, "isOpen" | "onOpenChange"> & {
  /**
   * The layer's id, unique among the layers of the drawer it is declared in, made of letters, digits, `-` and `_`
   * (it is written into the address, where a dot separates the layers).
   */
  readonly id: string;
};
