/**
 * Stackra file contract:
 * Purpose: unit tests of `StartRequirementAction`: the `requirement.start` action on its PUT route under
 *          `RequirementStatePermissions.work`, handing the caller and the call's instant to `RequirementCenterService`.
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
import { StartRequirementAction } from "#node/actions/start-requirement.action";
import { StartRequirementInput } from "#node/schemas/start-requirement-input.schema";
import type { RequirementCenterService } from "#node/services/requirement-center.service";

const NOW = new Date("2026-12-08T10:00:00Z");

describe("StartRequirementAction", () => {
  it("is the requirement.start action under its permission, on its route", () => {
    expect(kindOf(StartRequirementAction)?.options).toMatchObject({
      key: "requirement.start",
      permission: RequirementStatePermissions.work,
      actors: [ActorKind.User, ActorKind.Agent],
      endpoint: { method: HttpMethod.Put, path: "/app/requirements/:requirementId/start" },
    });
  });

  it("hands the work to the center with the caller and the call's instant", async () => {
    const result = { requirementId: "x", status: "in_progress" };
    const work = vi.fn(async () => result);
    const action = new StartRequirementAction({
      start: work,
    } as unknown as RequirementCenterService);
    const ctx = fakeActionContext({ now: () => new Date(NOW) });
    const CALL = { actorId: ctx.actor.id, at: NOW };

    expect(
      await action.handle(StartRequirementInput.create({ requirementId: "duns_number" }), ctx),
    ).toBe(result);
    expect(work).toHaveBeenCalledWith("duns_number", CALL);
  });
});
