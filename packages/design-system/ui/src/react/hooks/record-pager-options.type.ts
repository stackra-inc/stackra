/**
 * Stackra file contract:
 * Purpose: `RecordPagerOptions`, what `useRecordPager` takes: the list, the record shown, how to move, whether the
 *          record has unsaved edits and the resolved question that asks about them.
 * Boundary: a type only. Unlike the component's `confirmLeave`, `confirmLeave` here is already resolved: the web and
 *           native components fill it from their own `ConfirmationProvider` when the caller gives none.
 * Runtime: isomorphic
 * Governing contract: ADR 0305 (rule 12: one declaration per file); STA-3747 (plan S4, owner approval 2026-12-08).
 */
import type { RecordPagerContractProps } from "#contracts/types/record-pager-contract-props.type";

/** What `useRecordPager` takes. */
export type RecordPagerOptions = Pick<
  RecordPagerContractProps,
  "list" | "recordId" | "onMove" | "isDirty" | "confirmLeave"
>;
