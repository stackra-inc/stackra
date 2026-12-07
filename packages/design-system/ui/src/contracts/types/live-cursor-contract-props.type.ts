/**
 * Stackra file contract:
 * Purpose: the props every runtime's `LiveCursor` takes: whose pointer it is, where it is on the surface, the colour
 *          slot, an optional image and short activity line in its name tag, and whether it has gone idle.
 * Boundary: types only. `x` and `y` are in the surface's own units (ADR 0270 decision 6: the same for every peer at
 *           any zoom); the CursorLayer turns them into screen points with its viewport.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3: one API on web and native); ADR 0346 (decision 4: `awareness`, cursor and
 *          selection); STA-3422.
 */

/** Props shared by the web and native `LiveCursor`. */
export interface LiveCursorContractProps {
  /** The collaborator's name, shown in the name tag beside the pointer. */
  readonly name: string;
  /**
   * The horizontal position from the surface's left edge (a canvas is never mirrored). Inside a CursorLayer it is in
   * surface units and the layer applies its viewport; on its own it is in CSS pixels (points on native).
   */
  readonly x: number;
  /** The vertical position from the surface's top edge, in the same units as `x`. */
  readonly y: number;
  /**
   * The colour slot, 1 to 5 (the theme's categorical `chart-<n>` colours). Pass `presenceSlotOf(id, slot)` so the
   * person has the colour the PresenceBar gives them; the CursorLayer does this for its cursors. Without it the slot
   * is derived from `name`.
   */
  readonly colorSlot?: number | undefined;
  /** An image shown at the start of the name tag, such as the person's avatar or character portrait. */
  readonly src?: string | undefined;
  /** A short line under the name, such as "Adding a table"; omitted when empty. */
  readonly message?: string | undefined;
  /** True when the pointer has not moved for a while: the cursor fades so active collaborators stand out. */
  readonly isIdle?: boolean | undefined;
}
