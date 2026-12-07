/**
 * Stackra file contract:
 * Purpose: unit tests of `JoinWaitlistAction` (STA-3546): the anonymous, public, rate-limited `waitlist_entry.join`
 *          under its L2 permission and never a tool; in `waitlist` mode it joins the email and answers the same receipt
 *          for a new and a known email; in `open` and `invite_only` mode it refuses with `WaitlistClosedError` and
 *          writes nothing.
 * Boundary: test only; the action is called directly with a stand-in gate and waitlist.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0082; ADR 0098; STA-3546.
 */
import { kindOf } from "@stackra/container";
import { ActorKind, ApiArea } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { SignupMode } from "#contracts/enums/signup-mode.enum";
import { WaitlistClosedError } from "#core/errors/waitlist-closed.error";
import { WaitlistEntryPermissions } from "#node/access/waitlist-entry.permissions";
import { JoinWaitlistAction } from "#node/actions/join-waitlist.action";
import { JoinWaitlistInput } from "#node/schemas/join-waitlist-input.schema";
import type { SignupGateService } from "#node/services/signup-gate.service";
import type { WaitlistService } from "#node/services/waitlist.service";

/** The action in `mode`, with its waitlist's `join` spy. */
const actionIn = (mode: SignupMode) => {
  const join = vi.fn(async (_email: string) => ({}));
  const action = new JoinWaitlistAction(
    { mode: async () => mode } as unknown as SignupGateService,
    { join } as unknown as WaitlistService,
  );
  return { action, join };
};

describe("JoinWaitlistAction", () => {
  it("is the anonymous, public, rate-limited waitlist_entry.join and never a tool", () => {
    expect(kindOf(JoinWaitlistAction)?.options).toMatchObject({
      key: "waitlist_entry.join",
      permission: WaitlistEntryPermissions.join,
      actors: [ActorKind.Anonymous, ActorKind.User],
      area: ApiArea.Public,
      rateLimit: { perMinute: 5 },
      tool: false,
    });
  });

  it("joins the email in waitlist mode and answers only the receipt", async () => {
    const { action, join } = actionIn(SignupMode.Waitlist);

    const output = await action.handle(JoinWaitlistInput.create({ email: "rana@example.com" }));

    expect(join).toHaveBeenCalledWith("rana@example.com");
    expect({ ...output }).toEqual({ received: true });
  });

  it.each([SignupMode.Open, SignupMode.InviteOnly])(
    "refuses and writes nothing while sign-up is %s",
    async (mode) => {
      const { action, join } = actionIn(mode);

      await expect(
        action.handle(JoinWaitlistInput.create({ email: "rana@example.com" })),
      ).rejects.toEqual(WaitlistClosedError.create({ mode }));
      expect(join).not.toHaveBeenCalled();
    },
  );
});
