/**
 * Stackra file contract:
 * Purpose: `ReportContentAction`, `moderation.content_report.create@1`: a member reports an item, which joins (or opens
 *          again) its case in the staff queue and hides it at the auto-hide threshold.
 * Boundary: the reporter is the caller (`ctx.actor.id`), never an input. Reporting the same item again while the
 *           first report is open changes nothing and answers `created: false`. The reporter learns nothing about the
 *           case. The pipeline writes the audit entry; this action adds the item and the reason, never the note.
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 2, 3, 16 and 21); ADR 0136 (decision 5); STA-3547.
 */
import { Action, type ActionContext, Idempotency } from "@stackra/actions";
import { ActorKind, HttpMethod } from "@stackra/contracts";
import type { SettingsReader } from "@stackra/settings";

import { moderationRulesOf } from "#core/functions/moderation-rules-of.function";
import { ModerationSettings } from "#core/moderation.settings";
import type { ModerationService } from "#core/services/moderation.service";
import { ContentReportPermissions } from "#node/access/content-report.permissions";
import type { ReportContentInput } from "#node/schemas/report-content-input.schema";
import { ReportContentOutput } from "#node/schemas/report-content-output.schema";

/**
 * Files the caller's report.
 *
 * @example
 * await pipeline.execute(ReportContentAction, { kind: "photo", id: "pho_1", reason: "spam" }, { actor });
 */
export class ReportContentAction extends Action({
  key: "content_report.create",
  permission: ContentReportPermissions.create,
  actors: [ActorKind.User],
  idempotency: Idempotency.Optional,
  endpoint: { method: HttpMethod.Post, path: "/app/moderation/reports" },
}) {
  /** Files the reports. */
  private readonly moderation: ModerationService;

  /** The auto-hide threshold. */
  private readonly settings: SettingsReader;

  /**
   * @param moderation - files reports.
   * @param settings - the auto-hide threshold.
   */
  constructor(moderation: ModerationService, settings: SettingsReader) {
    super();
    this.moderation = moderation;
    this.settings = settings;
  }

  /**
   * Files the report.
   *
   * @throws ContentNotReportableError or CannotReportOwnContentError.
   */
  async handle(input: ReportContentInput, ctx: ActionContext): Promise<ReportContentOutput> {
    const rules = moderationRulesOf(await this.settings.get(ModerationSettings));
    const { report, created } = await this.moderation.report(
      {
        target: { kind: input.kind, id: input.id },
        reporterId: ctx.actor.id,
        reason: input.reason,
        ...(input.note === undefined ? {} : { note: input.note }),
      },
      rules,
      ctx.now(),
    );
    ctx.audit({ kind: input.kind, id: input.id, reason: input.reason });
    return ReportContentOutput.create({ reportId: report.id, created });
  }
}
