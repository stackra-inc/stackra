/**
 * Stackra file contract:
 * Purpose: unit tests of `AdmitWaitlistEntryAction` (STA-3546): `waitlist_entry.admit` under its L3 permission, for a
 *          person or an agent, as a tool; it loads the entry, authorizes against it and admits it at the call's
 *          instant in the actor's name, answering the entry's id and status, never its email.
 * Boundary: test only; the action is called directly with a stand-in waitlist service and a fake action context that
 *           records what it authorized.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0098; ADR 0305 (rule 28); STA-3546.
 */
import { fakeActionContext } from "@stackra/actions/testing";
import { kindOf } from "@stackra/container";
import { ActorKind, type PublicId } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { WaitlistStatus } from "#contracts/enums/waitlist-status.enum";
import { WaitlistEntryPermissions } from "#node/access/waitlist-entry.permissions";
import { AdmitWaitlistEntryAction } from "#node/actions/admit-waitlist-entry.action";
import { WaitlistEntry } from "#node/models/waitlist-entry.model";
import { AdmitWaitlistEntryInput } from "#node/schemas/admit-waitlist-entry-input.schema";
import type { WaitlistService } from "#node/services/waitlist.service";

const entryId = "wle_01ja0000000000000000000011" as PublicId<"wle">;

describe("AdmitWaitlistEntryAction", () => {
  it("is waitlist_entry.admit under its L3 permission, for a person or an agent, as a tool", () => {
    expect(kindOf(AdmitWaitlistEntryAction)?.options).toMatchObject({
      key: "waitlist_entry.admit",
      permission: WaitlistEntryPermissions.admit,
      actors: [ActorKind.User, ActorKind.Agent],
      tool: true,
    });
  });

  it("authorizes against the entry and admits it at the call's instant in the actor's name", async () => {
    const entry = Object.assign(new WaitlistEntry(), { id: entryId, email: "rana@example.com" });
    const admit = vi.fn(async (target: WaitlistEntry, by: string, at: Date) => {
      Object.assign(target, { status: WaitlistStatus.Admitted, admittedBy: by, admittedAt: at });
    });
    const findOneOrFail = vi.fn(async (_where: object) => entry);
    const action = new AdmitWaitlistEntryAction({
      findOneOrFail,
      admit,
    } as unknown as WaitlistService);
    const now = new Date("2026-12-07T09:00:00Z");
    const ctx = fakeActionContext({ now: () => new Date(now) });

    const output = await action.handle(AdmitWaitlistEntryInput.create({ entryId }), ctx);

    expect(findOneOrFail).toHaveBeenCalledWith({ id: entryId });
    expect(ctx.recorded.authorized).toEqual([entry]);
    expect(admit).toHaveBeenCalledWith(entry, ctx.actor.id, now);
    expect({ ...output }).toEqual({ entryId, status: WaitlistStatus.Admitted, invited: false });
  });
});
