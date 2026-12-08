/**
 * Stackra file contract:
 * Purpose: unit tests of `RequirementHistoryQuery`: the `requirement.history` query answers one requirement's audit
 *          trail newest first, dates as ISO 8601.
 * Boundary: test only; the real services over the in-memory harness.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; STA-3735 ("with an audit trail").
 */
import { fakeActionContext } from "@stackra/actions/testing";
import { kindOf } from "@stackra/container";
import { HttpMethod } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";

import { requirementsHarness } from "#node/__tests__/fixtures/requirements-harness.fixture";
import { RequirementHistoryQuery } from "#node/queries/requirement-history.query";
import { RequirementHistoryInput } from "#node/schemas/requirement-history-input.schema";

describe("RequirementHistoryQuery", () => {
  it("is the requirement.history query on its GET route", () => {
    expect(kindOf(RequirementHistoryQuery)?.options).toMatchObject({
      key: "requirement.history",
      endpoint: { method: HttpMethod.Get, path: "/app/requirements/:requirementId/history" },
    });
  });

  it("answers the trail newest first", async () => {
    const h = requirementsHarness();
    await h.center.attest("duns_number", "123456789", h.call());
    await h.center.complete("duns_number", h.call(new Date("2026-12-09T10:00:00Z")));
    const history = await new RequirementHistoryQuery(h.states).handle(
      RequirementHistoryInput.create({ requirementId: "duns_number" }),
      fakeActionContext(),
    );
    expect(history.entries.map((entry) => entry.kind)).toEqual([
      "completed",
      "attested",
      "started",
    ]);
    expect(history.entries[0]).toMatchObject({
      fromStatus: "in_progress",
      toStatus: "done",
      at: "2026-12-09T10:00:00.000Z",
    });
  });
});
