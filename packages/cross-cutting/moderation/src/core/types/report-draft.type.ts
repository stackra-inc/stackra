/**
 * Stackra file contract:
 * Purpose: `ReportDraft`, what a member's report carries before it is stored: the item, the reporter, the reason and
 *          an optional note.
 * Boundary: a type only; the service gives it an id and the time.
 * Runtime: isomorphic
 * Governing contract: STA-3547.
 */
import type { ReportReason } from "#contracts/enums/report-reason.enum";
import type { ContentRef } from "#contracts/types/content-ref.type";

/** A report to file. */
export interface ReportDraft {
  /** The reported item. */
  readonly target: ContentRef;

  /** The reporting member. */
  readonly reporterId: string;

  /** Why it is reported. */
  readonly reason: ReportReason;

  /** The member's own words. */
  readonly note?: string;
}
