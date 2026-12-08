/**
 * Stackra file contract:
 * Purpose: `ReportOutcome`, what filing a report did: the report (new, or the member's open one), whether it is new,
 *          the item's case after it, and whether this report hid the item.
 * Boundary: a type only.
 * Runtime: isomorphic
 * Governing contract: STA-3547.
 */
import type { ContentReport } from "#contracts/types/content-report.type";
import type { ModerationCase } from "#contracts/types/moderation-case.type";

/** A report's outcome. */
export interface ReportOutcome {
  /** The member's report. */
  readonly report: ContentReport;

  /** False when the member had already reported the item and that report is still open. */
  readonly created: boolean;

  /** The item's case now. */
  readonly moderationCase: ModerationCase;

  /** True when this report reached the auto-hide threshold and the item was hidden. */
  readonly autoHidden: boolean;
}
