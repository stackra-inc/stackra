/**
 * Stackra file contract:
 * Purpose: unit tests of the tenancy enums the `postgres` member store keeps: `MemberKind` and `InvitationStatus` hold
 *          their stored codes in order, and `InvitationStatus` never holds `expired`, which is only ever read.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0541 (decision 3); ADR 0208; ADR 0231 (snake_case codes).
 */
import { Enum } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";

import { InvitationStatus } from "#core/enums/invitation-status.enum";
import { MemberKind } from "#core/enums/member-kind.enum";

describe("member enums", () => {
  it("hold their stored codes", () => {
    expect(Enum.values(MemberKind)).toEqual(["internal", "external"]);
    expect(Enum.values(InvitationStatus)).toEqual(["pending", "accepted", "revoked"]);
  });

  it("never store expired", () => {
    expect(Enum.values(InvitationStatus)).not.toContain("expired");
  });
});
