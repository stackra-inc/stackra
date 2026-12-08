/**
 * Stackra file contract:
 * Purpose: `RecordViewer`, one other person on a record now, for the ViewerStack: who they are, their picture, and
 *          whether they are editing it or only viewing it.
 * Boundary: types only; presence itself (who is on which record) is the app's.
 * Runtime: isomorphic
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); STA-3799 (the viewer stack).
 */
import type { AvatarGroupItem } from "#contracts/types/avatar-group-item.type";

/** One other person on a record now. */
export interface RecordViewer extends AvatarGroupItem {
  /** True while they are editing the record, not only viewing it. */
  readonly isEditing?: boolean | undefined;
}
