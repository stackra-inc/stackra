/**
 * Stackra file contract:
 * Purpose: unit tests of `CompleteRequirementAction`: the `requirement.complete` action on its PUT route under
 *          `RequirementStatePermissions.attest`, handing the caller and the call's instant to `RequirementCenterService`.
 * Boundary: test only; the action is called directly with a stand-in center and a fake action context.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0098; STA-3735.
 */
import { fakeActionContext } from "@stackra/actions/testing";
import { kindOf } from "@stackra/container";
import { ActorKind, HttpMethod } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { RequirementStatePermissions } from "#node/access/requirement-state.permissions";
import { CompleteRequirementAction } from "#node/actions/complete-requirement.action";
import { CompleteRequirementInput } from "#node/schemas/complete-requirement-input.schema";
import type { RequirementCenterService } from "#node/services/requirement-center.service";

const NOW = new Date("2026-12-08T10:00:00Z");

describe("CompleteRequirementAction", () => {
  it("is the requirement.complete action under its permission, on its route", () => {
    expect(kindOf(CompleteRequirementAction)?.options).toMatchObject({
      key: "requirement.complete",
      permission: RequirementStatePermissions.attest,
      actors: [ActorKind.User, ActorKind.Agent],
      endpoint: { method: HttpMethod.Put, path: "/app/requirements/:requirementId/complete" },
    });
  });

  it("hands the work to the center with the caller and the call's instant", async () => {
    const result = { requirementId: "x", status: "in_progress" };
    const work = vi.fn(async () => result);
    const action = new CompleteRequirementAction({
      complete: work,
    } as unknown as RequirementCenterService);
    const ctx = fakeActionContext({ now: () => new Date(NOW) });
    const CALL = { actorId: ctx.actor.id, at: NOW };

    expect(
      await action.handle(CompleteRequirementInput.create({ requirementId: "age_rating" }), ctx),
    ).toBe(result);
    expect(work).toHaveBeenCalledWith("age_rating", CALL);
  });
});
