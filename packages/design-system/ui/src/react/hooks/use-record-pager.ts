/**
 * Stackra file contract:
 * Purpose: `useRecordPager(options)`, the state of a record drawer's previous and next: the record's place in the
 *          order its list shows right now, `move` (which asks first when the record has unsaved edits) and
 *          `saveAndNext`, or null while the list's current view does not hold the record.
 * Boundary: internal, in the shared React layer (web and native). It never navigates: `onMove` is the app's router.
 *           A dirty record moves only after `confirmLeave` answers yes; with no `confirmLeave` it does not move.
 * Runtime: isomorphic
 * Governing contract: ADR 0004 §1 (the shared React layer); STA-3747 (plan S4, owner approval 2026-12-08: moving asks
 *          first when there are unsaved edits; "Save and next" saves and then moves).
 */
import { useCallback } from "react";

import { pagerPositionOf } from "#core/functions/pager-position-of.function";
import type { RecordPagerOptions } from "#react/hooks/record-pager-options.type";
import type { RecordPagerState } from "#react/hooks/record-pager-state.type";
import { useListOrder } from "#react/hooks/use-list-order";

/**
 * The pager state of the record shown, in its list's current order.
 *
 * @param options - the list, the record, `onMove`, `isDirty` and the resolved `confirmLeave`.
 * @returns the state, or null when the list does not show the record now.
 * @example
 * const pager = useRecordPager({ list: "people", recordId: id, onMove: setId, isDirty, confirmLeave });
 * pager?.move("next");
 */
export function useRecordPager(options: RecordPagerOptions): RecordPagerState | null {
  const { list, recordId, onMove, isDirty = false, confirmLeave } = options;
  const position = pagerPositionOf(useListOrder(list), recordId);
  const previousId = position?.previousId;
  const nextId = position?.nextId;
  const move = useCallback(
    async (
      direction: "previous" | "next",
      moveOptions?: { readonly isSaved?: boolean | undefined },
    ) => {
      const target = direction === "next" ? nextId : previousId;
      if (target === undefined) return false;
      if (isDirty && moveOptions?.isSaved !== true) {
        // Never drop edits without a yes: no way to ask means no move.
        if (confirmLeave === undefined || !(await confirmLeave())) return false;
      }
      onMove(target);
      return true;
    },
    [nextId, previousId, isDirty, confirmLeave, onMove],
  );
  const saveAndNext = useCallback(
    async (save: () => unknown) => {
      // The record that was next when the person pressed: a save may re-sort the list under us.
      const target = nextId;
      if (target === undefined) return false;
      if ((await save()) === false) return false;
      onMove(target);
      return true;
    },
    [nextId, onMove],
  );
  return position === null ? null : { ...position, move, saveAndNext };
}
