/**
 * Stackra file contract:
 * Purpose: the props every runtime's `CursorLayer` takes: the surface it wraps, the live cursors drawn over it and the
 *          surface's pan and zoom.
 * Boundary: types only. The layer positions itself and its cursors, so the caller writes no positioning styles.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3: one API on web and native); ADR 0346 (decision 4); STA-3422.
 */
import type { ReactNode } from "react";

import type { CursorLayerItem } from "#contracts/types/cursor-layer-item.type";
import type { CursorLayerViewport } from "#contracts/types/cursor-layer-viewport.type";

/** Props shared by the web and native `CursorLayer`. */
export interface CursorLayerContractProps {
  /** The collaborators' cursors; the viewer's own pointer is never in this list. */
  readonly cursors: readonly CursorLayerItem[];
  /** The surface the cursors move over (a canvas, a grid, a document). */
  readonly children?: ReactNode;
  /** The surface's pan and zoom on this screen. Defaults to no pan and a zoom of 1. */
  readonly viewport?: CursorLayerViewport | undefined;
  /** False hides every cursor (a "show cursors" switch) while the surface stays. Defaults to true. */
  readonly isVisible?: boolean | undefined;
}
