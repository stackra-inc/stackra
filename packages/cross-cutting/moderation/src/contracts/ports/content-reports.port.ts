/**
 * Stackra file contract:
 * Purpose: the `ContentReports` port: where reports and the queue's cases are kept.
 * Boundary: an abstract class that is its own token. `file` is idempotent per member and item while their report is
 *           open; `saveCase` writes the whole case. The memory driver (`MemoryContentReportsDriver`) serves tests and
 *           one-process hosts; a database driver keeps the same rules (a unique open report per reporter and item).
 * Runtime: isomorphic
 * Governing contract: STA-3547.
 */
import { Port } from "@stackra/contracts";

import type { ContentRef } from "#contracts/types/content-ref.type";
import type { ContentReport } from "#contracts/types/content-report.type";
import type { ModerationCase } from "#contracts/types/moderation-case.type";
import type { ModerationQueuePage } from "#contracts/types/moderation-queue-page.type";
import type { ModerationQueueQuery } from "#contracts/types/moderation-queue-query.type";

/**
 * Keeps reports and cases.
 *
 * @example
 * const { report, created } = await reports.file(draft);
 */
export abstract class ContentReports extends Port {
  /**
   * Stores `report` unless its reporter already has an open report on the same item.
   *
   * @returns the stored or the existing open report, and whether it is new.
   */
  abstract file(
    report: ContentReport,
  ): Promise<{ readonly report: ContentReport; readonly created: boolean }>;

  /** The open reports on `target`, oldest first. */
  abstract openReports(target: ContentRef): Promise<readonly ContentReport[]>;

  /** Closes every open report on `target` at `at`; returns how many. */
  abstract closeReports(target: ContentRef, at: Date): Promise<number>;

  /** The case of `target`, or null. */
  abstract findCase(target: ContentRef): Promise<ModerationCase | null>;

  /** Writes `moderationCase`, replacing the one of the same item. */
  abstract saveCase(moderationCase: ModerationCase): Promise<void>;

  /** A page of the queue. */
  abstract queue(query: ModerationQueueQuery): Promise<ModerationQueuePage>;
}
