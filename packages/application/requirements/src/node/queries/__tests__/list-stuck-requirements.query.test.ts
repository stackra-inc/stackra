/**
 * Stackra file contract:
 * Purpose: unit tests of `ListStuckRequirementsQuery`: the staff queue answers the platform's rows to a platform call,
 *          filtered by reason, and nothing to a member's call.
 * Boundary: test only; the real services over the in-memory harness.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; STA-3735 ("Figentra staff see a queue of members stuck on a requirement").
 */
import { fakeActionContext } from "@stackra/actions/testing";
import { kindOf } from "@stackra/container";
import { HttpMethod } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";

import {
  requirementsHarness,
  SCOPE_A,
} from "#node/__tests__/fixtures/requirements-harness.fixture";
import { RequirementCasePermissions } from "#node/access/requirement-case.permissions";
import { ListStuckRequirementsQuery } from "#node/queries/list-stuck-requirements.query";
import { ListStuckRequirementsInput } from "#node/schemas/list-stuck-requirements-input.schema";

describe("ListStuckRequirementsQuery", () => {
  it("is the requirement.stuck query under the staff permission", () => {
    expect(kindOf(ListStuckRequirementsQuery)?.options).toMatchObject({
      key: "requirement.stuck",
      permission: RequirementCasePermissions.read,
      endpoint: { method: HttpMethod.Get, path: "/app/requirements/stuck" },
    });
  });

  it("shows the queue to a platform call only, filtered by reason", async () => {
    const h = requirementsHarness();
    await h.center.contactSupport("duns_number", "Help", h.call());
    const query = new ListStuckRequirementsQuery(h.cases);
    const member = await query.handle(
      ListStuckRequirementsInput.create({ reason: null }),
      fakeActionContext(),
    );
    expect(member.cases).toEqual([]);
    h.as(undefined);
    const staff = await query.handle(
      ListStuckRequirementsInput.create({ reason: null }),
      fakeActionContext(),
    );
    expect(staff.cases).toEqual([
      {
        scopeId: SCOPE_A,
        requirementId: "duns_number",
        status: "not_started",
        reason: "support_requested",
        since: "2026-12-08T10:00:00.000Z",
        supportConversationId: "conv_1",
      },
    ]);
    const filtered = await query.handle(
      ListStuckRequirementsInput.create({ reason: "waiting_on_store" }),
      fakeActionContext(),
    );
    expect(filtered.cases).toEqual([]);
  });
});
