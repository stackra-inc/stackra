/**
 * Stackra file contract:
 * Purpose: unit tests of `ListRequirementsQuery`: the `requirement.list` query on GET /app/requirements answers one
 *          checklist per store from the resolved catalogue and the caller's scope's progress only.
 * Boundary: test only; the real services over the in-memory harness, a fake query context.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; STA-3735.
 */
import { fakeActionContext } from "@stackra/actions/testing";
import { kindOf } from "@stackra/container";
import { HttpMethod } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";

import {
  requirementsHarness,
  SCOPE_B,
} from "#node/__tests__/fixtures/requirements-harness.fixture";
import { RequirementStatePermissions } from "#node/access/requirement-state.permissions";
import { ListRequirementsQuery } from "#node/queries/list-requirements.query";
import { ListRequirementsInput } from "#node/schemas/list-requirements-input.schema";

describe("ListRequirementsQuery", () => {
  it("is the requirement.list query on GET /app/requirements", () => {
    expect(kindOf(ListRequirementsQuery)?.options).toMatchObject({
      key: "requirement.list",
      permission: RequirementStatePermissions.read,
      endpoint: { method: HttpMethod.Get, path: "/app/requirements" },
    });
  });

  it("answers one checklist per store with the caller's progress and nobody else's", async () => {
    const h = requirementsHarness();
    await h.center.start("duns_number", h.call());
    const query = new ListRequirementsQuery(h.catalogue, h.states);
    const overview = await query.handle(ListRequirementsInput.create({}), fakeActionContext());
    expect(overview.catalogueVersion).toBe("2026-12-08");
    expect(overview.checklists.map((checklist) => checklist.store)).toEqual([
      "app_store",
      "google_play",
    ]);
    const duns = overview.checklists[0]?.items.find((item) => item.id === "duns_number");
    expect(duns?.status).toBe("in_progress");
    h.as(SCOPE_B);
    const other = await query.handle(ListRequirementsInput.create({}), fakeActionContext());
    expect(other.checklists[0]?.items.find((item) => item.id === "duns_number")?.status).toBe(
      "not_started",
    );
  });
});
