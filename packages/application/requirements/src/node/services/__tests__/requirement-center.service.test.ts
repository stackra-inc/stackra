/**
 * Stackra file contract:
 * Purpose: unit tests of `RequirementCenterService`, the work behind every Requirements Center action: start (with
 *          dependencies), attest (with a recorded, validated answer), mark waiting, complete (with its
 *          preconditions), run the automatic check (pass, fail, reopen), contact support, and the daily reminders,
 *          each with its audit entry, its event and its staff-queue row.
 * Boundary: test only; the real services over the in-memory harness (`requirementsHarness`).
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; STA-3735.
 */
import { takeRecordedEvents } from "@stackra/events";
import { beforeEach, describe, expect, it } from "@stackra/testing";

import { AttestationInvalidError } from "#core/errors/attestation-invalid.error";
import { RequirementBlockedError } from "#core/errors/requirement-blocked.error";
import { RequirementMoveRefusedError } from "#core/errors/requirement-move-refused.error";
import { RequirementNotFoundError } from "#core/errors/requirement-not-found.error";
import {
  requirementsHarness,
  SCOPE_A,
} from "#node/__tests__/fixtures/requirements-harness.fixture";
import { RequirementReminderDue } from "#node/events/requirement-reminder-due.event";
import { RequirementStatusChanged } from "#node/events/requirement-status-changed.event";
import { RequirementSupportRequested } from "#node/events/requirement-support-requested.event";

const DAY = 86_400_000;

describe("RequirementCenterService", () => {
  let h: ReturnType<typeof requirementsHarness>;

  beforeEach(() => {
    h = requirementsHarness({
      platformTeamIds: ["FIGENTRA01"],
      platformLegalNames: ["Figentra Ltd"],
    });
  });

  /** The scope's row for `id`. */
  const row = (id: string) => h.rowsIn(SCOPE_A).find((state) => state.requirementId === id);

  it("starts a requirement once, with its audit entry and its status event", async () => {
    const change = await h.center.start("duns_number", h.call());
    expect(change.status).toBe("in_progress");
    await h.center.start("duns_number", h.call());
    expect(
      h.auditsIn(SCOPE_A).map((entry) => [entry.kind, entry.fromStatus, entry.toStatus]),
    ).toEqual([["started", "not_started", "in_progress"]]);
    const events = takeRecordedEvents(row("duns_number") as never);
    expect(events.filter((event) => event instanceof RequirementStatusChanged)).toHaveLength(1);
  });

  it("refuses an unknown id and a start while a dependency is open", async () => {
    await expect(h.center.start("nope", h.call())).rejects.toBeInstanceOf(RequirementNotFoundError);
    await expect(h.center.start("apple_org_enrolment", h.call())).rejects.toBeInstanceOf(
      RequirementBlockedError,
    );
  });

  it("records a validated answer, then completes; completing without an answer is refused", async () => {
    await expect(h.center.complete("privacy_policy_url", h.call())).rejects.toBeInstanceOf(
      RequirementMoveRefusedError,
    );
    await expect(
      h.center.attest("privacy_policy_url", "http://insecure.example", h.call()),
    ).rejects.toBeInstanceOf(AttestationInvalidError);
    const attested = await h.center.attest(
      "privacy_policy_url",
      " https://acme.example/privacy ",
      h.call(),
    );
    expect(attested).toMatchObject({
      status: "in_progress",
      answer: "https://acme.example/privacy",
    });
    const done = await h.center.complete("privacy_policy_url", h.call());
    expect(done.status).toBe("done");
    expect(h.auditsIn(SCOPE_A).map((entry) => entry.kind)).toEqual([
      "started",
      "attested",
      "completed",
    ]);
    expect(h.auditsIn(SCOPE_A)[1]?.detail).toBe("https://acme.example/privacy");
  });

  it("refuses an answer to an automatic requirement and a check of an attested one", async () => {
    await h.center.attest("duns_number", "123456789", h.call());
    await h.center.complete("duns_number", h.call());
    await h.center.attest("apple_org_enrolment", "Acme Ltd", h.call());
    await h.center.complete("apple_org_enrolment", h.call());
    await expect(h.center.attest("app_store_connection", "yes", h.call())).rejects.toBeInstanceOf(
      RequirementMoveRefusedError,
    );
    await expect(h.center.runCheck("duns_number", h.call())).rejects.toBeInstanceOf(
      RequirementMoveRefusedError,
    );
  });

  it("marks waiting on the store with the member's note, starting it first", async () => {
    const change = await h.center.markWaiting("duns_number", "D&B case 42", h.call());
    expect(change.status).toBe("waiting_on_store");
    expect(h.auditsIn(SCOPE_A).map((entry) => [entry.kind, entry.detail])).toEqual([
      ["started", null],
      ["waiting", "D&B case 42"],
    ]);
  });

  it("completes an automatic requirement when its check passes and reopens it when a later one fails", async () => {
    await h.center.attest("duns_number", "123456789", h.call());
    await h.center.complete("duns_number", h.call());
    await h.center.attest("apple_org_enrolment", "Acme Ltd", h.call());
    await h.center.complete("apple_org_enrolment", h.call());

    const failed = await h.center.runCheck("app_store_connection", h.call());
    expect(failed).toMatchObject({
      status: "in_progress",
      lastCheckPassed: false,
      lastCheckCode: "connection_missing",
    });

    h.probe.set(SCOPE_A, "app_store", {
      connected: true,
      working: true,
      teamId: "ACME000001",
      accountName: "Acme",
    });
    const passed = await h.center.runCheck("app_store_connection", h.call());
    expect(passed).toMatchObject({ status: "done", lastCheckPassed: true });

    h.probe.set(SCOPE_A, "app_store", {
      connected: true,
      working: false,
      teamId: "ACME000001",
      accountName: "Acme",
    });
    const reopened = await h.center.runCheck("app_store_connection", h.call());
    expect(reopened).toMatchObject({ status: "in_progress", lastCheckCode: "connection_failing" });
    expect(
      h
        .auditsIn(SCOPE_A)
        .map((entry) => entry.kind)
        .slice(-2),
    ).toEqual(["check_failed", "reopened"]);
  });

  it("reopens a done requirement and the seller check that read it when the answer changes", async () => {
    await h.center.attest("duns_number", "123456789", h.call());
    await h.center.complete("duns_number", h.call());
    await h.center.attest("apple_org_enrolment", "Acme Ltd", h.call());
    await h.center.complete("apple_org_enrolment", h.call());
    h.probe.set(SCOPE_A, "app_store", {
      connected: true,
      working: true,
      teamId: "ACME000001",
      accountName: "Acme",
    });
    await h.center.runCheck("app_store_connection", h.call());
    await h.center.attest("app_identity", "yes", h.call());
    await h.center.complete("app_identity", h.call());
    await h.center.attest("store_listing", "yes", h.call());
    await h.center.complete("store_listing", h.call());
    h.listings.set(SCOPE_A, "app_store", {
      seller: "Acme Ltd",
      copyrightHolder: "© 2026 Acme Ltd",
    });
    expect((await h.center.runCheck("listing_seller_apple", h.call())).status).toBe("done");

    const changed = await h.center.attest("apple_org_enrolment", "Other Name Ltd", h.call());
    expect(changed).toMatchObject({ status: "in_progress", answer: "Other Name Ltd" });
    expect(row("listing_seller_apple")?.status).toBe("in_progress");
    // the same answer again changes nothing
    await h.center.complete("apple_org_enrolment", h.call());
    expect((await h.center.attest("apple_org_enrolment", "Other Name Ltd", h.call())).status).toBe(
      "done",
    );
  });

  it("opens one support conversation per requirement, records the event and queues the case for staff", async () => {
    const first = await h.center.contactSupport(
      "duns_number",
      "Apple cannot find our number",
      h.call(),
    );
    const second = await h.center.contactSupport("duns_number", "Still stuck", h.call());
    expect(first.conversationId).toBe("conv_1");
    expect(second.conversationId).toBe("conv_1");
    expect(h.desk.requests[0]).toMatchObject({
      scopeId: SCOPE_A,
      requirementId: "duns_number",
      title: "D-U-N-S number",
    });
    const events = takeRecordedEvents(row("duns_number") as never);
    expect(events.filter((event) => event instanceof RequirementSupportRequested)).toHaveLength(2);
    expect(h.allCases).toHaveLength(1);
    expect(h.allCases[0]).toMatchObject({
      scopeId: SCOPE_A,
      requirementId: "duns_number",
      reason: "support_requested",
      tenantId: null,
    });
  });

  it("reminds a member quiet past the window once per window, and queues the stuck ones", async () => {
    const start = new Date("2026-12-01T10:00:00Z");
    await h.center.start("duns_number", h.call(start));
    takeRecordedEvents(row("duns_number") as never);

    expect(await h.center.remind(1000, h.call(new Date(start.getTime() + 2 * DAY)))).toEqual({
      reminded: 0,
      queued: 0,
    });
    expect(await h.center.remind(1000, h.call(new Date(start.getTime() + 3 * DAY)))).toEqual({
      reminded: 1,
      queued: 0,
    });
    expect(await h.center.remind(1000, h.call(new Date(start.getTime() + 4 * DAY)))).toEqual({
      reminded: 0,
      queued: 0,
    });
    const later = await h.center.remind(1000, h.call(new Date(start.getTime() + 8 * DAY)));
    expect(later).toEqual({ reminded: 1, queued: 1 });
    const reminders = takeRecordedEvents(row("duns_number") as never).filter(
      (event) => event instanceof RequirementReminderDue,
    );
    expect(reminders).toHaveLength(2);
    expect(reminders[0]).toMatchObject({
      requirementId: "duns_number",
      idleDays: 3,
      link: "/requirements?item=duns_number",
    });
    expect(h.allCases[0]).toMatchObject({ reason: "waiting_on_member" });
  });
});
