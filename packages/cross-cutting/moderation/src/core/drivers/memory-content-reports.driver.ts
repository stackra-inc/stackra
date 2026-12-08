/**
 * Stackra file contract:
 * Purpose: `MemoryContentReportsDriver`, an in-memory `ContentReports` for tests, development and one-process hosts:
 *          reports by id, cases by item key, and the queue sorted most reported first, then oldest first.
 * Boundary: the memory driver every port ships before its durable one (ADR 0266); its name is the file prefix
 *           (`memory`). The cursor is the offset into the sorted queue, so a page boundary can shift when cases change
 *           between pages; a database driver uses a keyset cursor. Nothing survives a restart.
 * Runtime: isomorphic
 * Governing contract: ADR 0266 (decision 2); STA-3547.
 */
import { Driver } from "@stackra/container";

import { ModerationStatus } from "#contracts/enums/moderation-status.enum";
import { ContentReports } from "#contracts/ports/content-reports.port";
import type { ContentRef } from "#contracts/types/content-ref.type";
import type { ContentReport } from "#contracts/types/content-report.type";
import type { ModerationCase } from "#contracts/types/moderation-case.type";
import type { ModerationQueuePage } from "#contracts/types/moderation-queue-page.type";
import type { ModerationQueueQuery } from "#contracts/types/moderation-queue-query.type";
import { contentKeyOf } from "#core/functions/content-key-of.function";

/** The states the queue shows when a query names none. */
const WORKING: readonly ModerationStatus[] = [ModerationStatus.Open, ModerationStatus.InReview];

/**
 * Reports and cases in Maps.
 *
 * @example
 * const moderation = new ModerationService(new MemoryContentReportsDriver(), targets);
 */
export class MemoryContentReportsDriver extends Driver(ContentReports) {
  /** Reports by id. */
  private readonly reports = new Map<string, ContentReport>();

  /** Cases by item key. */
  private readonly cases = new Map<string, ModerationCase>();

  /** Stores a report unless its reporter has an open one on the same item. */
  async file(
    report: ContentReport,
  ): Promise<{ readonly report: ContentReport; readonly created: boolean }> {
    const key = contentKeyOf(report.target);
    for (const existing of this.reports.values())
      if (
        existing.closedAt === undefined &&
        existing.reporterId === report.reporterId &&
        contentKeyOf(existing.target) === key
      )
        return { report: existing, created: false };
    this.reports.set(report.id, report);
    return { report, created: true };
  }

  /** The open reports on an item, oldest first. */
  async openReports(target: ContentRef): Promise<readonly ContentReport[]> {
    const key = contentKeyOf(target);
    return [...this.reports.values()]
      .filter((report) => report.closedAt === undefined && contentKeyOf(report.target) === key)
      .toSorted((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  }

  /** Closes an item's open reports. */
  async closeReports(target: ContentRef, at: Date): Promise<number> {
    let closed = 0;
    for (const report of await this.openReports(target)) {
      this.reports.set(report.id, { ...report, closedAt: at });
      closed += 1;
    }
    return closed;
  }

  /** The case of an item. */
  async findCase(target: ContentRef): Promise<ModerationCase | null> {
    return this.cases.get(contentKeyOf(target)) ?? null;
  }

  /** Writes a case. */
  async saveCase(moderationCase: ModerationCase): Promise<void> {
    this.cases.set(contentKeyOf(moderationCase.target), moderationCase);
  }

  /** A page of the queue. */
  async queue(query: ModerationQueueQuery): Promise<ModerationQueuePage> {
    const statuses = query.statuses ?? WORKING;
    const limit = Math.min(Math.max(query.limit ?? 25, 1), 100);
    const offset = Number.parseInt(query.cursor ?? "0", 10) || 0;
    const sorted = [...this.cases.values()]
      .filter((each) => statuses.includes(each.status))
      .filter((each) => query.kind === undefined || each.target.kind === query.kind)
      .toSorted(
        (a, b) =>
          b.openReports - a.openReports ||
          a.firstReportedAt.getTime() - b.firstReportedAt.getTime(),
      );
    const cases = sorted.slice(offset, offset + limit);
    const nextOffset = offset + cases.length;
    return nextOffset < sorted.length ? { cases, next: String(nextOffset) } : { cases };
  }
}
