/**
 * Stackra file contract:
 * Purpose: unit tests of `ContactRequirementSupportAction`: the `requirement.support` action on its PUT route, which
 *          answers the conversation the center opened.
 * Boundary: test only; a stand-in center and a fake action context.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; STA-3735.
 */
import { fakeActionContext } from "@stackra/actions/testing";
import { kindOf } from "@stackra/container";
import { HttpMethod } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { RequirementStatePermissions } from "#node/access/requirement-state.permissions";
import { ContactRequirementSupportAction } from "#node/actions/contact-requirement-support.action";
import { ContactRequirementSupportInput } from "#node/schemas/contact-requirement-support-input.schema";
import type { RequirementCenterService } from "#node/services/requirement-center.service";

describe("ContactRequirementSupportAction", () => {
  it("is the requirement.support action on its PUT route", () => {
    expect(kindOf(ContactRequirementSupportAction)?.options).toMatchObject({
      key: "requirement.support",
      permission: RequirementStatePermissions.work,
      endpoint: { method: HttpMethod.Put, path: "/app/requirements/:requirementId/support" },
    });
  });

  it("answers the conversation the center opened", async () => {
    const contactSupport = vi.fn(async () => ({ conversationId: "conv_1", url: null }));
    const action = new ContactRequirementSupportAction({
      contactSupport,
    } as unknown as RequirementCenterService);
    const ctx = fakeActionContext();
    const output = await action.handle(
      ContactRequirementSupportInput.create({ requirementId: "duns_number", message: "Help" }),
      ctx,
    );
    expect({ ...output }).toEqual({ conversationId: "conv_1", url: null });
    expect(contactSupport).toHaveBeenCalledWith(
      "duns_number",
      "Help",
      expect.objectContaining({ actorId: ctx.actor.id }),
    );
  });
});
