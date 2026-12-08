/**
 * Stackra file contract:
 * Purpose: unit tests of `markStoreInviteSent`: the member's "sent" is recorded once, without verifying anything, and
 *          another scope's or a revoked invite is refused.
 * Boundary: test only; pure.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0439 (decision 8); STA-3666.
 */
import { describe, expect, it } from "@stackra/testing";

import { markStoreInviteSent } from "#core/functions/mark-store-invite-sent.function";
import { revokeStoreInvite } from "#core/functions/revoke-store-invite.function";

import { AT, PLAY_INVITE, SCOPE } from "./fixtures/store-invites.fixture";

describe("markStoreInviteSent", () => {
  it("records the first sent time and verifies nothing", () => {
    const sent = markStoreInviteSent(PLAY_INVITE, { scopeId: SCOPE, at: AT });
    expect(sent).toMatchObject({ status: "invited", sentAt: AT.toISOString() });
    expect(markStoreInviteSent(sent, { scopeId: SCOPE, at: new Date() }).sentAt).toBe(
      AT.toISOString(),
    );
  });

  it("refuses another scope's invite and a revoked one", () => {
    expect(() => markStoreInviteSent(PLAY_INVITE, { scopeId: "scp_other", at: AT })).toThrow(
      expect.objectContaining({ reason: "scope_mismatch" }),
    );
    const revoked = revokeStoreInvite(PLAY_INVITE, { scopeId: SCOPE, at: AT });
    expect(() => markStoreInviteSent(revoked, { scopeId: SCOPE, at: AT })).toThrow(
      expect.objectContaining({ reason: "revoked" }),
    );
  });
});
