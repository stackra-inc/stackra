/**
 * Stackra file contract:
 * Purpose: unit tests of `AttestRequirementAction`: the `requirement.attest` action on its PUT route under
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
import { AttestRequirementAction } from "#node/actions/attest-requirement.action";
import { AttestRequirementInput } from "#node/schemas/attest-requirement-input.schema";
import type { RequirementCenterService } from "#node/services/requirement-center.service";

const NOW = new Date("2026-12-08T10:00:00Z");

describe("AttestRequirementAction", () => {
  it("is the requirement.attest action under its permission, on its route", () => {
    expect(kindOf(AttestRequirementAction)?.options).toMatchObject({
      key: "requirement.attest",
      permission: RequirementStatePermissions.attest,
      actors: [ActorKind.User, ActorKind.Agent],
      endpoint: { method: HttpMethod.Put, path: "/app/requirements/:requirementId/attest" },
    });
  });

  it("hands the work to the center with the caller and the call's instant", async () => {
    const result = { requirementId: "x", status: "in_progress" };
    const work = vi.fn(async () => result);
    const action = new AttestRequirementAction({
      attest: work,
    } as unknown as RequirementCenterService);
    const ctx = fakeActionContext({ now: () => new Date(NOW) });
    const CALL = { actorId: ctx.actor.id, at: NOW };

    expect(
      await action.handle(
        AttestRequirementInput.create({
          requirementId: "support_url",
          answer: "https://acme.example/help",
        }),
        ctx,
      ),
    ).toBe(result);
    expect(work).toHaveBeenCalledWith("support_url", "https://acme.example/help", CALL);
  });
});
