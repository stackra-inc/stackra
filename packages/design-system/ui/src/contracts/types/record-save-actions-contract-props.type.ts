/**
 * Stackra file contract:
 * Purpose: `RecordSaveActionsContractProps`, the props every runtime's `RecordSaveActions` takes: the footer actions of
 *          an edit drawer opened from a list, where "Save and next" is the primary action while the list has a next
 *          record and Save stays beside it.
 * Boundary: types only; saving is the caller's `onSave`, moving is the caller's `onMove`, as on `RecordPager`.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3: one API on web and native); STA-3747 (plan S4, owner approval 2026-12-08).
 */
import type { RecordPagerContractProps } from "#contracts/types/record-pager-contract-props.type";

/** Props shared by the web and native `RecordSaveActions`. */
export interface RecordSaveActionsContractProps extends Pick<
  RecordPagerContractProps,
  "list" | "recordId" | "onMove"
> {
  /**
   * Saves the record. Resolve (or return) `false` when the save failed: "Save and next" then stays on this record.
   * Anything else counts as saved.
   */
  readonly onSave: () => unknown;
  /** True while a save started elsewhere runs: both buttons refuse presses. */
  readonly isSaving?: boolean | undefined;
  /** True to refuse presses on both buttons (nothing to save, or the form is invalid). */
  readonly isDisabled?: boolean | undefined;
  /** The Save button's words. Defaults to the `ui` catalogue's "Save". */
  readonly saveLabel?: string | undefined;
  /** The "Save and next" button's words. Defaults to the `ui` catalogue's "Save and next". */
  readonly saveAndNextLabel?: string | undefined;
}
