/**
 * Stackra file contract:
 * Purpose: unit tests of `ModerationService`: reporting (unknown items, own items, one open report per member and
 *          item, counts by reason, auto-hide at the threshold and never with 0), the queue order and filters, claims
 *          (live, lapsed, renewed) and decisions (visibility through the host, reports closed, a decided case opened
 *          again by a new report).
 * Boundary: test only; the memory driver and `FakeModerationTargets` stand in for storage and the host.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-3547.
 */
import { describe, expect, it } from "@stackra/testing";

import { ContentVisibility } from "#contracts/enums/content-visibility.enum";
import { ModerationDecision } from "#contracts/enums/moderation-decision.enum";
import { ModerationStatus } from "#contracts/enums/moderation-status.enum";
import { ReportReason } from "#contracts/enums/report-reason.enum";
import { MemoryContentReportsDriver } from "#core/drivers/memory-content-reports.driver";
import { CannotReportOwnContentError } from "#core/errors/cannot-report-own-content.error";
import { ContentNotReportableError } from "#core/errors/content-not-reportable.error";
import { ModerationCaseClaimedError } from "#core/errors/moderation-case-claimed.error";
import { ModerationCaseNotFoundError } from "#core/errors/moderation-case-not-found.error";
import { ModerationService } from "#core/services/moderation.service";
import type { ModerationRules } from "#core/types/moderation-rules.type";
import { FakeModerationTargets } from "#testing/fake-moderation-targets.fake";

const photo = { kind: "photo", id: "pho_1" };
const post = { kind: "post", id: "pst_1" };
const rules: ModerationRules = { autoHideThreshold: 3, claimMinutes: 30 };
const t0 = new Date("2026-12-08T10:00:00Z");

/** `t0` plus `minutes`. */
function at(minutes: number): Date {
  return new Date(t0.getTime() + minutes * 60_000);
}

/** The service over fresh fakes. */
function harness() {
  const targets = new FakeModerationTargets();
  targets.know({
    "photo:pho_1": "usr_author",
    "post:pst_1": "usr_author",
  });
  const reports = new MemoryContentReportsDriver();
  const moderation = new ModerationService(reports, targets);
  return { targets, reports, moderation };
}

describe("ModerationService#report", () => {
  it("refuses an unknown item and a member's own item", async () => {
    const { moderation } = harness();
    await expect(
      moderation.report(
        { target: { kind: "photo", id: "nope" }, reporterId: "usr_1", reason: ReportReason.Spam },
        rules,
        t0,
      ),
    ).rejects.toThrow(ContentNotReportableError);
    await expect(
      moderation.report(
        { target: photo, reporterId: "usr_author", reason: ReportReason.Spam },
        rules,
        t0,
      ),
    ).rejects.toThrow(CannotReportOwnContentError);
  });

  it("keeps one open report per member and item and counts reasons", async () => {
    const { moderation } = harness();
    const first = await moderation.report(
      { target: photo, reporterId: "usr_1", reason: ReportReason.Spam, note: "  buy now  " },
      rules,
      t0,
    );
    expect(first.created).toBe(true);
    expect(first.report).toMatchObject({ note: "buy now" });
    expect(first.report.id).toMatch(/^[0-9a-f-]{36}$/u);
    const again = await moderation.report(
      { target: photo, reporterId: "usr_1", reason: ReportReason.Hate },
      rules,
      at(1),
    );
    expect(again.created).toBe(false);
    expect(again.report.id).toBe(first.report.id);
    const second = await moderation.report(
      { target: photo, reporterId: "usr_2", reason: ReportReason.Hate },
      rules,
      at(2),
    );
    expect(second.moderationCase).toMatchObject({
      status: ModerationStatus.Open,
      openReports: 2,
      reasons: { spam: 1, hate: 1 },
      firstReportedAt: t0,
      lastReportedAt: at(2),
      visibility: ContentVisibility.Visible,
    });
  });

  it("hides an item at the threshold, once, and never with a threshold of 0", async () => {
    const { moderation, targets } = harness();
    for (const reporterId of ["usr_1", "usr_2"])
      await moderation.report({ target: photo, reporterId, reason: ReportReason.Spam }, rules, t0);
    const third = await moderation.report(
      { target: photo, reporterId: "usr_3", reason: ReportReason.Spam },
      rules,
      t0,
    );
    expect(third.autoHidden).toBe(true);
    const fourth = await moderation.report(
      { target: photo, reporterId: "usr_4", reason: ReportReason.Spam },
      rules,
      t0,
    );
    expect(fourth.autoHidden).toBe(false);
    expect(targets.changes).toEqual([{ key: "photo:pho_1", visibility: ContentVisibility.Hidden }]);
    const off = harness();
    for (const reporterId of ["usr_1", "usr_2", "usr_3"])
      await off.moderation.report(
        { target: photo, reporterId, reason: ReportReason.Spam },
        { ...rules, autoHideThreshold: 0 },
        t0,
      );
    expect(off.targets.changes).toEqual([]);
  });
});

describe("ModerationService queue, claim and decide", () => {
  it("orders the queue by open reports, then by the oldest first report", async () => {
    const { moderation } = harness();
    await moderation.report(
      { target: post, reporterId: "usr_1", reason: ReportReason.Spam },
      rules,
      t0,
    );
    await moderation.report(
      { target: photo, reporterId: "usr_1", reason: ReportReason.Spam },
      rules,
      at(1),
    );
    await moderation.report(
      { target: photo, reporterId: "usr_2", reason: ReportReason.Spam },
      rules,
      at(2),
    );
    const page = await moderation.queue();
    expect(page.cases.map((each) => each.target.kind)).toEqual(["photo", "post"]);
    const first = await moderation.queue({ limit: 1 });
    expect(first.next).toBe("1");
    expect((await moderation.queue({ limit: 1, cursor: "1" })).cases[0]?.target).toEqual(post);
    expect((await moderation.queue({ kind: "post" })).cases).toHaveLength(1);
  });

  it("refuses a live claim of another staff member, takes over a lapsed one, and renews one's own", async () => {
    const { moderation } = harness();
    await moderation.report(
      { target: photo, reporterId: "usr_1", reason: ReportReason.Spam },
      rules,
      t0,
    );
    const claimed = await moderation.claim(photo, "stf_1", rules, t0);
    expect(claimed).toMatchObject({
      status: ModerationStatus.InReview,
      claimedBy: "stf_1",
      claimedAt: t0,
    });
    await expect(moderation.claim(photo, "stf_2", rules, at(29))).rejects.toThrow(
      ModerationCaseClaimedError,
    );
    await expect(
      moderation.decide(
        photo,
        { decision: ModerationDecision.Hide, staffId: "stf_2" },
        rules,
        at(29),
      ),
    ).rejects.toThrow(ModerationCaseClaimedError);
    expect((await moderation.claim(photo, "stf_1", rules, at(10))).claimedAt).toEqual(at(10));
    expect((await moderation.claim(photo, "stf_2", rules, at(41))).claimedBy).toBe("stf_2");
    await expect(moderation.claim(post, "stf_1", rules, t0)).rejects.toThrow(
      ModerationCaseNotFoundError,
    );
  });

  it("decides through the host, closes the reports and opens again on a new report", async () => {
    const { moderation, targets } = harness();
    await moderation.report(
      { target: photo, reporterId: "usr_1", reason: ReportReason.Spam },
      rules,
      t0,
    );
    const removed = await moderation.decide(
      photo,
      { decision: ModerationDecision.Remove, staffId: "stf_1", note: " spam ring " },
      rules,
      at(5),
    );
    expect(removed).toMatchObject({
      status: ModerationStatus.Actioned,
      openReports: 0,
      reasons: {},
      visibility: ContentVisibility.Removed,
      decision: ModerationDecision.Remove,
      decidedBy: "stf_1",
      decidedAt: at(5),
      decisionNote: "spam ring",
    });
    expect(removed.claimedBy).toBeUndefined();
    expect((await moderation.caseOf(photo)).reports).toEqual([]);
    const reopened = await moderation.report(
      { target: photo, reporterId: "usr_1", reason: ReportReason.Other },
      rules,
      at(6),
    );
    expect(reopened.created).toBe(true);
    expect(reopened.moderationCase).toMatchObject({
      status: ModerationStatus.Open,
      openReports: 1,
      firstReportedAt: at(6),
      visibility: ContentVisibility.Removed,
      decision: ModerationDecision.Remove,
    });
    const restored = await moderation.decide(
      photo,
      { decision: ModerationDecision.Restore, staffId: "stf_1" },
      rules,
      at(7),
    );
    expect(restored).toMatchObject({
      status: ModerationStatus.Dismissed,
      visibility: ContentVisibility.Visible,
    });
    expect(restored.decisionNote).toBeUndefined();
    expect(targets.changes.map((change) => change.visibility)).toEqual([
      ContentVisibility.Removed,
      ContentVisibility.Visible,
    ]);
  });

  it("dismissing a visible item changes nothing on the host", async () => {
    const { moderation, targets } = harness();
    await moderation.report(
      { target: post, reporterId: "usr_1", reason: ReportReason.Other },
      rules,
      t0,
    );
    const dismissed = await moderation.decide(
      post,
      { decision: ModerationDecision.Dismiss, staffId: "stf_1" },
      rules,
      t0,
    );
    expect(dismissed.status).toBe(ModerationStatus.Dismissed);
    expect(targets.changes).toEqual([]);
    expect((await moderation.queue()).cases).toEqual([]);
    expect((await moderation.queue({ statuses: [ModerationStatus.Dismissed] })).cases).toHaveLength(
      1,
    );
  });
});
