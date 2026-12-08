/**
 * Stackra file contract:
 * Purpose: `RouteDrawerLayer`, what the content of a drawer addressed by the URL reads with `useDrawerLayer()`: its
 *          depth in the stack, its width and form and how to change the width, whether it holds unsaved edits, and
 *          the two ways to close it (one that asks first when there are edits, one that does not, for after a save).
 * Boundary: types only; `OverlayDrawer` provides it. `ResourceDrawer`'s width menu reads `width`, `canSetWidth` and
 *           `setWidth`.
 * Runtime: browser
 * Governing contract: ADR 0305 (one declaration per file); STA-3051; STA-3811 (the width menu).
 */
import type { DrawerWidth } from "#contracts/enums/drawer-width.enum";
import type { RouteDrawerSize } from "#contracts/enums/route-drawer-size.enum";
import type { DrawerLayout } from "#core/types/drawer-layout.type";

/** One layer of a drawer stack, as its content sees it. */
export interface RouteDrawerLayer {
  /** The layer's depth: 1 for the drawer at the bottom, 2 and 3 for the layers stacked over it. */
  readonly depth: number;
  /**
   * The width it opened at, on the new scale; the third layer is always `full`.
   *
   * @deprecated Use `width`, the step the layer is on now. Removed in the next minor release.
   */
  readonly size: RouteDrawerSize;
  /**
   * The step of the width scale the layer is on now: `narrow`, `standard`, `wide` or `full`; none while a width dragged
   * by the resize edge sits between steps.
   */
  readonly width: DrawerWidth | undefined;
  /** True when its width can change: a side drawer below the third layer (the third opens as a page). */
  readonly canSetWidth: boolean;
  /** Sets the width to a step and remembers it for the kind of drawer, as the resize edge and the width menu do. */
  readonly setWidth: (width: DrawerWidth) => void;
  /** The form it takes in the window now (a side drawer, a bottom sheet, a phone sheet). */
  readonly layout: DrawerLayout;
  /** True while the layer holds edits that closing would drop. */
  readonly isDirty: boolean;
  /** True while the layer's "discard unsaved changes?" question is showing. */
  readonly isPrompting: boolean;
  /** Marks the layer as holding unsaved edits (true) or as saved (false). */
  readonly setDirty: (isDirty: boolean) => void;
  /** Closes the layer, asking inside it first when it holds unsaved edits: Close, Cancel, Back and Escape use it. */
  readonly requestClose: () => void;
  /** Closes the layer without asking, for after a successful save. */
  readonly forceClose: () => void;
}
