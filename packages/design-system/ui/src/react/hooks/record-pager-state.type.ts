/**
 * Stackra file contract:
 * Purpose: `RecordPagerState`, what `useRecordPager` returns while the record is in the list's current view: its
 *          place ("5 of 7"), its neighbours, `move` (which asks first when there are unsaved edits) and `saveAndNext`.
 * Boundary: a type only.
 * Runtime: isomorphic
 * Governing contract: ADR 0305 (rule 12: one declaration per file); STA-3747 (plan S4, owner approval 2026-12-08).
 */
import type { PagerPosition } from "#core/types/pager-position.type";

/** A record's place in its list, and how to step from it. */
export interface RecordPagerState extends PagerPosition {
  /**
   * Shows the previous or next record. With unsaved edits it asks first, unless `isSaved` says they were just saved.
   *
   * @returns true once `onMove` ran; false at the end of the list, or when the person chose to keep editing.
   */
  readonly move: (
    direction: "previous" | "next",
    options?: { readonly isSaved?: boolean | undefined },
  ) => Promise<boolean>;
  /**
   * Runs `save`, then shows the record that was next when it was called, without asking (the edits are saved). A
   * `save` that returns or resolves `false` stays on this record.
   *
   * @returns true once `onMove` ran.
   */
  readonly saveAndNext: (save: () => unknown) => Promise<boolean>;
}
