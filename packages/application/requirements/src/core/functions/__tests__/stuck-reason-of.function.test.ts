/**
 * Stackra file contract:
 * Purpose: unit tests of `stuckReasonOf`: support requests always queue an open requirement; quiet in-progress work
 *          and over-long store waits queue it after their windows; done and untouched ones never do.
 * Boundary: test only; pure function.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; STA-3735 ("a queue of members stuck on a requirement").
 */
import { describe, expect, it } from "@stackra/testing";

import type { RequirementDefinition } from "#contracts/types/requirement-definition.type";
import { stuckReasonOf } from "#core/functions/stuck-reason-of.function";
import type { ProgressSnapshot } from "#core/types/progress-snapshot.type";

const now = new Date("2026-12-20T00:00:00Z");
const daysAgo = (days: number) => new Date(now.getTime() - days * 86_400_000);
const windows = { stuckAfterDays: 7 };

/** A snapshot with the given fields over a fresh in-progress one. */
const snap = (fields: Partial<ProgressSnapshot>): ProgressSnapshot => ({
  requirementId: "duns_number",
  status: "in_progress",
  answer: null,
  lastCheck: null,
  supportConversationId: null,
  statusSince: now,
  updatedAt: now,
  ...fields,
});

/** A requirement waiting on the store for `days`. */
const waiting = (days: number) => snap({ status: "waiting_on_store", statusSince: daysAgo(days) });

const waitsTwoWeeks = { typicalWait: { minDays: 1, maxDays: 14 } } as RequirementDefinition;

describe("stuckReasonOf", () => {
  it("queues an open support request whatever the dates", () => {
    expect(stuckReasonOf(snap({ supportConversationId: "conv_1" }), undefined, now, windows)).toBe(
      "support_requested",
    );
    expect(
      stuckReasonOf(
        snap({ status: "not_started", supportConversationId: "c" }),
        undefined,
        now,
        windows,
      ),
    ).toBe("support_requested");
  });

  it("queues quiet in-progress work after the stuck window only", () => {
    expect(stuckReasonOf(snap({ updatedAt: daysAgo(6) }), undefined, now, windows)).toBeNull();
    expect(stuckReasonOf(snap({ updatedAt: daysAgo(7) }), undefined, now, windows)).toBe(
      "waiting_on_member",
    );
  });

  it("queues a store wait past the typical wait, else past the stuck window", () => {
    expect(stuckReasonOf(waiting(10), waitsTwoWeeks, now, windows)).toBeNull();
    expect(stuckReasonOf(waiting(15), waitsTwoWeeks, now, windows)).toBe("waiting_on_store");
    expect(stuckReasonOf(waiting(8), undefined, now, windows)).toBe("waiting_on_store");
  });

  it("never queues a done or untouched requirement", () => {
    expect(
      stuckReasonOf(snap({ status: "done", updatedAt: daysAgo(90) }), undefined, now, windows),
    ).toBeNull();
    expect(
      stuckReasonOf(
        snap({ status: "not_started", updatedAt: daysAgo(90) }),
        undefined,
        now,
        windows,
      ),
    ).toBeNull();
  });
});
