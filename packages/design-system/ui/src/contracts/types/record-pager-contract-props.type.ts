/**
 * Stackra file contract:
 * Purpose: `RecordPagerContractProps`, the props every runtime's `RecordPager` takes: which list's order to step
 *          through, the record shown now, how to show another one, and whether unsaved edits must be asked about first.
 * Boundary: types only. The router is the app's: the pager never navigates, it calls `onMove` with the next id.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3: one API on web and native); STA-3747 (plan S4, owner approval 2026-12-08).
 */

/** Props shared by the web and native `RecordPager`. */
export interface RecordPagerContractProps {
  /**
   * The key the list published its order under: a list's `usePublishListOrder(key, ids)`, or a table's
   * `onRowOrderChange` wired to `useListOrderPublisher(key)`.
   */
  readonly list: string;
  /** The id of the record shown now; the pager hides while the list's current view does not hold it. */
  readonly recordId: string | null | undefined;
  /**
   * Shows another record of the list: replace the route's record id (`swapPathId` helps) or set the open id. Called
   * only after the unsaved-changes question, if there was one, was answered yes.
   */
  readonly onMove: (recordId: string) => void;
  /** True while the record shown has unsaved edits: moving asks first. Defaults to false. */
  readonly isDirty?: boolean | undefined;
  /**
   * Asks whether unsaved edits may be dropped, resolving true to move on: a drawer's own inline question, or a
   * `LeaveConfirmation`'s `confirmLeave`. Left out, the nearest `ConfirmationProvider` asks; with neither, a dirty
   * record does not move, so edits are never dropped without a yes.
   */
  readonly confirmLeave?: (() => boolean | Promise<boolean>) | undefined;
  /** The group's accessible name. Defaults to the `ui` catalogue's "Records in this list". */
  readonly label?: string | undefined;
}
