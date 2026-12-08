/**
 * Stackra file contract:
 * Purpose: `DrawerCover`, what the layers opened over a drawer tell it: the depth and width of the top layer (so a lower
 *          layer is drawn at the top width plus a strip per depth), whether any of them holds unsaved edits, and how to
 *          go back to it.
 * Boundary: types only; internal to `react/route-drawer`. Each `OverlayDrawer` reports one to the drawer under it
 *           through `DrawerCoverContext` while it is open as a side drawer.
 * Runtime: browser
 * Governing contract: ADR 0305 (one declaration per file); STA-3811 (the strips of the layers below).
 */

/** What covers a drawer. */
export interface DrawerCover {
  /** The depth of the top layer of the stack. */
  readonly depth: number;
  /** The top layer's width in pixels, or `null` when it is full. */
  readonly width: number | null;
  /** True when a layer over the drawer holds unsaved edits. */
  readonly hasDirty: boolean;
  /** Goes back to the drawer: closes the layers over it, asking first in a layer that holds unsaved edits. */
  readonly back: () => void;
}
