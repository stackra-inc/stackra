/**
 * Stackra file contract:
 * Purpose: `ContentReport`, one member's report of one item: who, why, an optional note, when, and whether it is still
 *          open.
 * Boundary: a type only. A member has at most one open report per item; reporting again while it is open changes
 *           nothing. The reporter's id is never shown to the item's author.
 * Runtime: isomorphic
 * Governing contract: STA-3547.
 */
import type { ReportReason } from "#contracts/enums/report-reason.enum";
import type { ContentRef } from "#contracts/types/content-ref.type";

/** A member's report. */
export interface ContentReport {
  /** The report's id. */
  readonly id: string;

  /** The reported item. */
  readonly target: ContentRef;

  /** The reporting member's user id. */
  readonly reporterId: string;

  /** Why it is reported. */
  readonly reason: ReportReason;

  /** The member's own words, when given. */
  readonly note?: string;

  /** When it was filed. */
  readonly createdAt: Date;

  /** When a decision closed it; absent while open. */
  readonly closedAt?: Date;
}
