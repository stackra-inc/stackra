/**
 * Stackra file contract:
 * Purpose: unit tests of `MarkRequirementWaitingAction`: the `requirement.wait` action on its PUT route under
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
import { MarkRequirementWaitingAction } from "#node/actions/mark-requirement-waiting.action";
import { MarkRequirementWaitingInput } from "#node/schemas/mark-requirement-waiting-input.schema";
import type { RequirementCenterService } from "#node/services/requirement-center.service";

const NOW = new Date("2026-12-08T10:00:00Z");

describe("MarkRequirementWaitingAction", () => {
  it("is the requirement.wait action under its permission, on its route", () => {
    expect(kindOf(MarkRequirementWaitingAction)?.options).toMatchObject({
      key: "requirement.wait",
      permission: RequirementStatePermissions.work,
      actors: [ActorKind.User, ActorKind.Agent],
      endpoint: { method: HttpMethod.Put, path: "/app/requirements/:requirementId/waiting" },
    });
  });

  it("hands the work to the center with the caller and the call's instant", async () => {
    const result = { requirementId: "x", status: "in_progress" };
    const work = vi.fn(async () => result);
    const action = new MarkRequirementWaitingAction({
      markWaiting: work,
    } as unknown as RequirementCenterService);
    const ctx = fakeActionContext({ now: () => new Date(NOW) });
    const CALL = { actorId: ctx.actor.id, at: NOW };

    expect(
      await action.handle(
        MarkRequirementWaitingInput.create({ requirementId: "duns_number", note: "case 42" }),
        ctx,
      ),
    ).toBe(result);
    expect(work).toHaveBeenCalledWith("duns_number", "case 42", CALL);
  });
});
