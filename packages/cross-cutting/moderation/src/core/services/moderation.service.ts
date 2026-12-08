/**
 * Stackra file contract:
 * Purpose: `ModerationService`, content reports and the staff queue: a member reports an item, the item's case
 *          counts the open reports (hiding the item at the auto-hide threshold), staff list the queue, claim a case
 *          and decide it (dismiss, hide, remove or restore), which closes its reports and sets the item's visibility
 *          through the host.
 * Boundary: isomorphic, over the `ContentReports` and `ModerationTargets` ports; the dashboard settings arrive as
 *           `ModerationRules`. A member cannot report their own item or one the host does not know. Reporting twice
 *           while the first report is open changes nothing. A report on a decided item opens its case again (its
 *           visibility stays as decided until staff decide again). A claim blocks other staff for the claim minutes;
 *           deciding claims an unclaimed case on the way. The service never names a reporter to anyone; the actions'
 *           audit entries come from the action pipeline.
 * Runtime: isomorphic
 * Governing contract: STA-3547 (content reports and a staff moderation queue).
 */
import { Service } from "@stackra/container";

import { ContentVisibility } from "#contracts/enums/content-visibility.enum";
import { ModerationDecision } from "#contracts/enums/moderation-decision.enum";
import { ModerationStatus } from "#contracts/enums/moderation-status.enum";
import type { ContentReports } from "#contracts/ports/content-reports.port";
import type { ModerationTargets } from "#contracts/ports/moderation-targets.port";
import type { ContentRef } from "#contracts/types/content-ref.type";
import type { ContentReport } from "#contracts/types/content-report.type";
import type { ModerationCase } from "#contracts/types/moderation-case.type";
import type { ModerationQueuePage } from "#contracts/types/moderation-queue-page.type";
import type { ModerationQueueQuery } from "#contracts/types/moderation-queue-query.type";
import { CannotReportOwnContentError } from "#core/errors/cannot-report-own-content.error";
import { ContentNotReportableError } from "#core/errors/content-not-reportable.error";
import { ModerationCaseClaimedError } from "#core/errors/moderation-case-claimed.error";
import { ModerationCaseNotFoundError } from "#core/errors/moderation-case-not-found.error";
import { isClaimLive } from "#core/functions/is-claim-live.function";
import type { DecisionDraft } from "#core/types/decision-draft.type";
import type { ModerationRules } from "#core/types/moderation-rules.type";
import type { ReportDraft } from "#core/types/report-draft.type";
import type { ReportOutcome } from "#core/types/report-outcome.type";

/** The visibility each decision gives the item. */
const VISIBILITY_OF: Readonly<Record<ModerationDecision, ContentVisibility>> = {
  [ModerationDecision.Dismiss]: ContentVisibility.Visible,
  [ModerationDecision.Hide]: ContentVisibility.Hidden,
  [ModerationDecision.Remove]: ContentVisibility.Removed,
  [ModerationDecision.Restore]: ContentVisibility.Visible,
};

/** The queue state each decision leaves the case in. */
const STATUS_OF: Readonly<Record<ModerationDecision, ModerationStatus>> = {
  [ModerationDecision.Dismiss]: ModerationStatus.Dismissed,
  [ModerationDecision.Hide]: ModerationStatus.Actioned,
  [ModerationDecision.Remove]: ModerationStatus.Actioned,
  [ModerationDecision.Restore]: ModerationStatus.Dismissed,
};

/**
 * Files reports and works the queue.
 *
 * @example
 * await moderation.report({ target, reporterId, reason: ReportReason.Spam }, rules, now);
 * await moderation.decide(target, { decision: ModerationDecision.Hide, staffId }, rules, now);
 */
export class ModerationService extends Service {
  /** Reports and cases. */
  private readonly reports: ContentReports;

  /** The host's items. */
  private readonly targets: ModerationTargets;

  /**
   * @param reports - reports and cases.
   * @param targets - the host's items.
   */
  constructor(reports: ContentReports, targets: ModerationTargets) {
    super();
    this.reports = reports;
    this.targets = targets;
  }

  /**
   * Files a member's report and updates the item's case.
   *
   * @throws ContentNotReportableError when the host does not know the item; CannotReportOwnContentError when the
   *         member wrote it.
   */
  async report(draft: ReportDraft, rules: ModerationRules, now: Date): Promise<ReportOutcome> {
    const author = await this.targets.authorOf(draft.target);
    if (author === null) throw ContentNotReportableError.create();
    if (author === draft.reporterId) throw CannotReportOwnContentError.create();
    const { report, created } = await this.reports.file({
      id: crypto.randomUUID(),
      target: draft.target,
      reporterId: draft.reporterId,
      reason: draft.reason,
      ...(draft.note === undefined || draft.note.trim() === "" ? {} : { note: draft.note.trim() }),
      createdAt: now,
    });
    const found = await this.reports.findCase(draft.target);
    if (!created && found !== null)
      return { report, created, moderationCase: found, autoHidden: false };
    const base =
      found === null || this.isClosed(found) ? this.opened(draft.target, found, now) : found;
    const reasons = { ...base.reasons, [report.reason]: (base.reasons[report.reason] ?? 0) + 1 };
    let moderationCase: ModerationCase = {
      ...base,
      openReports: base.openReports + 1,
      reasons,
      lastReportedAt: now,
    };
    const autoHidden =
      rules.autoHideThreshold > 0 &&
      moderationCase.openReports >= rules.autoHideThreshold &&
      moderationCase.visibility === ContentVisibility.Visible;
    if (autoHidden) {
      await this.targets.setVisibility(draft.target, ContentVisibility.Hidden);
      moderationCase = { ...moderationCase, visibility: ContentVisibility.Hidden };
    }
    await this.reports.saveCase(moderationCase);
    return { report, created, moderationCase, autoHidden };
  }

  /** A page of the queue, most reported and longest waiting first. */
  async queue(query: ModerationQueueQuery = {}): Promise<ModerationQueuePage> {
    return this.reports.queue(query);
  }

  /**
   * The case of `target` and its open reports, for the staff detail page.
   *
   * @throws ModerationCaseNotFoundError when the item has no case.
   */
  async caseOf(target: ContentRef): Promise<{
    readonly moderationCase: ModerationCase;
    readonly reports: readonly ContentReport[];
  }> {
    const moderationCase = await this.requireCase(target);
    return { moderationCase, reports: await this.reports.openReports(target) };
  }

  /**
   * Claims the case for `staffId`, so other staff see it is being worked on.
   *
   * @throws ModerationCaseNotFoundError when the item has no case; ModerationCaseClaimedError when another staff
   *         member's claim has not lapsed.
   */
  async claim(
    target: ContentRef,
    staffId: string,
    rules: ModerationRules,
    now: Date,
  ): Promise<ModerationCase> {
    const found = await this.requireCase(target);
    if (isClaimLive(found, staffId, now, rules.claimMinutes))
      throw ModerationCaseClaimedError.create();
    const claimed: ModerationCase = {
      ...found,
      status: ModerationStatus.InReview,
      claimedBy: staffId,
      claimedAt: now,
    };
    await this.reports.saveCase(claimed);
    return claimed;
  }

  /**
   * Decides the case: sets the item's visibility through the host, closes its open reports and records the decision.
   *
   * @throws ModerationCaseNotFoundError when the item has no case; ModerationCaseClaimedError when another staff
   *         member's claim has not lapsed.
   */
  async decide(
    target: ContentRef,
    draft: DecisionDraft,
    rules: ModerationRules,
    now: Date,
  ): Promise<ModerationCase> {
    const found = await this.requireCase(target);
    if (isClaimLive(found, draft.staffId, now, rules.claimMinutes))
      throw ModerationCaseClaimedError.create();
    const visibility = VISIBILITY_OF[draft.decision];
    if (visibility !== found.visibility) await this.targets.setVisibility(target, visibility);
    await this.reports.closeReports(target, now);
    const { claimedBy: _claimedBy, claimedAt: _claimedAt, decisionNote: _note, ...rest } = found;
    const decided: ModerationCase = {
      ...rest,
      status: STATUS_OF[draft.decision],
      openReports: 0,
      reasons: {},
      visibility,
      decision: draft.decision,
      decidedBy: draft.staffId,
      decidedAt: now,
      ...(draft.note === undefined || draft.note.trim() === ""
        ? {}
        : { decisionNote: draft.note.trim() }),
    };
    await this.reports.saveCase(decided);
    return decided;
  }

  /**
   * The case of `target`.
   *
   * @throws ModerationCaseNotFoundError when there is none.
   */
  private async requireCase(target: ContentRef): Promise<ModerationCase> {
    const found = await this.reports.findCase(target);
    if (found === null) throw ModerationCaseNotFoundError.create();
    return found;
  }

  /** Whether a case was decided and waits for a new report to open again. */
  private isClosed(moderationCase: ModerationCase): boolean {
    return (
      moderationCase.status === ModerationStatus.Actioned ||
      moderationCase.status === ModerationStatus.Dismissed
    );
  }

  /** A freshly opened case, keeping a decided case's visibility and decision history. */
  private opened(target: ContentRef, previous: ModerationCase | null, now: Date): ModerationCase {
    return {
      ...previous,
      target,
      status: ModerationStatus.Open,
      openReports: 0,
      reasons: {},
      firstReportedAt: now,
      lastReportedAt: now,
      visibility: previous?.visibility ?? ContentVisibility.Visible,
    };
  }
}
