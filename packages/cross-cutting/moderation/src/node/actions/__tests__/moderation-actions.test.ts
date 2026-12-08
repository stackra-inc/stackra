/**
 * Stackra file contract:
 * Purpose: unit tests of the moderation actions and query: keys, permissions and routes; a report is filed as the
 *          caller and audited without its note; staff claim and decide as themselves; the queue answers a page.
 * Boundary: test only; the actions run over the real service, the memory driver, the fake host and a fake context.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0136 (decision 5); STA-3547.
 */
import { fakeActionContext } from "@stackra/actions/testing";
import { kindOf } from "@stackra/container";
import { HttpMethod } from "@stackra/contracts";
import type { SettingsReader } from "@stackra/settings";
import { describe, expect, it } from "@stackra/testing";

import { ModerationDecision } from "#contracts/enums/moderation-decision.enum";
import { ModerationStatus } from "#contracts/enums/moderation-status.enum";
import { ReportReason } from "#contracts/enums/report-reason.enum";
import { MemoryContentReportsDriver } from "#core/drivers/memory-content-reports.driver";
import { ModerationSettings } from "#core/moderation.settings";
import { ModerationService } from "#core/services/moderation.service";
import { ContentReportPermissions } from "#node/access/content-report.permissions";
import { ModerationCasePermissions } from "#node/access/moderation-case.permissions";
import { ClaimModerationCaseAction } from "#node/actions/claim-moderation-case.action";
import { DecideModerationCaseAction } from "#node/actions/decide-moderation-case.action";
import { ReportContentAction } from "#node/actions/report-content.action";
import { ModerationQueueQuery } from "#node/queries/moderation-queue.query";
import { DecideModerationCaseInput } from "#node/schemas/decide-moderation-case-input.schema";
import { ModerationCaseInput } from "#node/schemas/moderation-case-input.schema";
import { ModerationQueueInput } from "#node/schemas/moderation-queue-input.schema";
import { ReportContentInput } from "#node/schemas/report-content-input.schema";
import { FakeModerationTargets } from "#testing/fake-moderation-targets.fake";

/** A settings reader answering the defaults. */
const settings = { get: async () => new ModerationSettings() } as unknown as SettingsReader;

describe("moderation actions", () => {
  it("are on their routes under their permissions", () => {
    expect(kindOf(ReportContentAction)?.options).toMatchObject({
      key: "content_report.create",
      permission: ContentReportPermissions.create,
      endpoint: { method: HttpMethod.Post, path: "/app/moderation/reports" },
    });
    expect(kindOf(ClaimModerationCaseAction)?.options).toMatchObject({
      key: "moderation_case.claim",
      permission: ModerationCasePermissions.claim,
    });
    expect(kindOf(DecideModerationCaseAction)?.options).toMatchObject({
      key: "moderation_case.decide",
      permission: ModerationCasePermissions.decide,
    });
    expect(kindOf(ModerationQueueQuery)?.options).toMatchObject({
      key: "moderation_case.list",
      permission: ModerationCasePermissions.read,
      endpoint: { method: HttpMethod.Get, path: "/admin/moderation/cases" },
    });
  });

  it("files as the caller, then staff list, claim and decide the case", async () => {
    const targets = new FakeModerationTargets({ "photo:pho_1": "usr_author" });
    const moderation = new ModerationService(
      new MemoryContentReportsDriver(),
      targets,
      () => "rep_1",
    );
    const member = fakeActionContext();
    const filed = await new ReportContentAction(moderation, settings).handle(
      ReportContentInput.create({
        kind: "photo",
        id: "pho_1",
        reason: ReportReason.Spam,
        note: "private words",
      }),
      member,
    );
    expect(filed.created).toBe(true);
    expect(member.recorded.audit).toEqual({ kind: "photo", id: "pho_1", reason: "spam" });
    expect((await moderation.caseOf({ kind: "photo", id: "pho_1" })).reports[0]?.reporterId).toBe(
      member.actor.id,
    );

    const queue = await new ModerationQueueQuery(moderation).handle(
      ModerationQueueInput.create({}),
      fakeActionContext(),
    );
    expect(queue.cases).toHaveLength(1);

    const staff = fakeActionContext();
    const claimed = await new ClaimModerationCaseAction(moderation, settings).handle(
      ModerationCaseInput.create({ kind: "photo", id: "pho_1" }),
      staff,
    );
    expect(claimed.status).toBe(ModerationStatus.InReview);
    const decided = await new DecideModerationCaseAction(moderation, settings).handle(
      DecideModerationCaseInput.create({
        kind: "photo",
        id: "pho_1",
        decision: ModerationDecision.Hide,
      }),
      staff,
    );
    expect(decided).toMatchObject({ status: ModerationStatus.Actioned, decidedBy: staff.actor.id });
    expect(staff.recorded.audit).toEqual({ kind: "photo", id: "pho_1", decision: "hide" });
    expect(targets.changes).toEqual([{ key: "photo:pho_1", visibility: "hidden" }]);
  });
});
