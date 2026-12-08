/**
 * Stackra file contract:
 * Purpose: Stand-in barrel: the `./contracts` entry of @stackra/moderation: the `ContentReports` and
 *          `ModerationTargets` ports, the `ReportReason`, `ModerationStatus`, `ModerationDecision` and
 *          `ContentVisibility` words, and the report, case and queue types, until `stackra gen` writes the entry
 *          barrels (STA-339).
 * Boundary: names each re-export and declares nothing. The leaf: it imports no other entry of this package.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 15); the STA-347 stand-in barrel decision; STA-3547.
 */
export { ContentVisibility } from "#contracts/enums/content-visibility.enum";
export { ModerationDecision } from "#contracts/enums/moderation-decision.enum";
export { ModerationStatus } from "#contracts/enums/moderation-status.enum";
export { ReportReason } from "#contracts/enums/report-reason.enum";
export { ContentReports } from "#contracts/ports/content-reports.port";
export { ModerationTargets } from "#contracts/ports/moderation-targets.port";
export type { ContentRef } from "#contracts/types/content-ref.type";
export type { ContentReport } from "#contracts/types/content-report.type";
export type { ModerationCase } from "#contracts/types/moderation-case.type";
export type { ModerationQueuePage } from "#contracts/types/moderation-queue-page.type";
export type { ModerationQueueQuery } from "#contracts/types/moderation-queue-query.type";
