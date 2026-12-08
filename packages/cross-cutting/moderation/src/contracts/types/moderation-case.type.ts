/**
 * Stackra file contract:
 * Purpose: `ModerationCase`, one reported item in the staff queue: the item, its status, how many open reports it has
 *          and for which reasons, when it was first and last reported, who claimed it, whether it is hidden now,
 *          and the last decision.
 * Boundary: a type only; one case per item. Reporter ids are not in it, so the queue can be shown to staff without
 *           naming who reported.
 * Runtime: isomorphic
 * Governing contract: STA-3547 (the staff moderation queue).
 */
import type { ContentVisibility } from "#contracts/enums/content-visibility.enum";
import type { ModerationDecision } from "#contracts/enums/moderation-decision.enum";
import type { ModerationStatus } from "#contracts/enums/moderation-status.enum";
import type { ReportReason } from "#contracts/enums/report-reason.enum";
import type { ContentRef } from "#contracts/types/content-ref.type";

/** A queue item. */
export interface ModerationCase {
  /** The reported item. */
  readonly target: ContentRef;

  /** Where it is in the queue. */
  readonly status: ModerationStatus;

  /** Open reports on it. */
  readonly openReports: number;

  /** Open reports by reason. */
  readonly reasons: Readonly<Partial<Record<ReportReason, number>>>;

  /** When it was first reported (since it last opened). */
  readonly firstReportedAt: Date;

  /** When it was last reported. */
  readonly lastReportedAt: Date;

  /** The staff member working on it, while in review. */
  readonly claimedBy?: string;

  /** When it was claimed. */
  readonly claimedAt?: Date;

  /** The item's visibility as this package last set it. */
  readonly visibility: ContentVisibility;

  /** The last decision, once there is one. */
  readonly decision?: ModerationDecision;

  /** Who made it. */
  readonly decidedBy?: string;

  /** When it was decided. */
  readonly decidedAt?: Date;

  /** The staff member's note on the decision. */
  readonly decisionNote?: string;
}
