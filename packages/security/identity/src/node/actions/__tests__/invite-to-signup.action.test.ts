/**
 * Stackra file contract:
 * Purpose: unit tests of `InviteToSignupAction` (STA-3546): `waitlist_entry.invite` under its L3 permission, for a
 *          person or an agent, as a tool; it invites the email at the call's instant in the actor's name and answers
 *          the entry's id and status, never its email.
 * Boundary: test only; the action is called directly with a stand-in waitlist service and a fake action context.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0098; STA-3546.
 */
import { fakeActionContext } from "@stackra/actions/testing";
import { kindOf } from "@stackra/container";
import { ActorKind, type PublicId } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { WaitlistStatus } from "#contracts/enums/waitlist-status.enum";
import { WaitlistEntryPermissions } from "#node/access/waitlist-entry.permissions";
import { InviteToSignupAction } from "#node/actions/invite-to-signup.action";
import { WaitlistEntry } from "#node/models/waitlist-entry.model";
import { InviteToSignupInput } from "#node/schemas/invite-to-signup-input.schema";
import type { WaitlistService } from "#node/services/waitlist.service";

const entryId = "wle_01ja0000000000000000000012" as PublicId<"wle">;

describe("InviteToSignupAction", () => {
  it("is waitlist_entry.invite under its L3 permission, for a person or an agent, as a tool", () => {
    expect(kindOf(InviteToSignupAction)?.options).toMatchObject({
      key: "waitlist_entry.invite",
      permission: WaitlistEntryPermissions.invite,
      actors: [ActorKind.User, ActorKind.Agent],
      tool: true,
    });
  });

  it("invites the email at the call's instant in the actor's name", async () => {
    const invite = vi.fn(async (email: string, by: string, at: Date) =>
      Object.assign(new WaitlistEntry(), {
        id: entryId,
        email,
        status: WaitlistStatus.Admitted,
        invited: true,
        admittedBy: by,
        admittedAt: at,
      }),
    );
    const action = new InviteToSignupAction({ invite } as unknown as WaitlistService);
    const now = new Date("2026-12-07T09:00:00Z");
    const ctx = fakeActionContext({ now: () => new Date(now) });

    const output = await action.handle(
      InviteToSignupInput.create({ email: "rana@example.com" }),
      ctx,
    );

    expect(invite).toHaveBeenCalledWith("rana@example.com", ctx.actor.id, now);
    expect({ ...output }).toEqual({ entryId, status: WaitlistStatus.Admitted, invited: true });
  });
});
