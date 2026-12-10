/**
 * Stackra file contract:
 * Purpose: unit tests of `IdentityTargetKind`: the two ways an identity provider calls a target, webhook and call.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0206 (amendment of 2026-12-09); STA-4010.
 */
import { Enum } from "@stackra/contracts";
import { describe, expect, expectTypeOf, it } from "@stackra/testing";

import { IdentityTargetKind } from "#core/enums/identity-target-kind.enum";

describe("IdentityTargetKind", () => {
  it("lists the two kinds", () => {
    expect(Enum.values(IdentityTargetKind)).toEqual(["webhook", "call"]);
    expectTypeOf<IdentityTargetKind>().toEqualTypeOf<"webhook" | "call">();
  });
});
