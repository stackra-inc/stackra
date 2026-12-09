/**
 * Stackra file contract:
 * Purpose: unit tests of `authDataAssurance`: the `assurance` of `CallAuthenticator`'s auth data is read back with its
 *          time as a `Date`, an ISO string or epoch milliseconds; an unknown level, a bad time and non-string methods
 *          are dropped field by field; auth data with no `assurance` (or none at all) carries none.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0406 (amendment of 2026-12-09, STA-3978).
 */
import { AssuranceLevel } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";

import { authDataAssurance } from "#server/functions/auth-data-assurance.function";

const AT = new Date("2026-12-09T10:00:00.000Z");

describe("authDataAssurance", () => {
  it("reads the assurance back, whatever form Encore gave the time", () => {
    for (const authTime of [AT, AT.toISOString(), AT.getTime()])
      expect(
        authDataAssurance({ assurance: { amr: ["pwd", "otp"], authTime, level: "aal2" } }),
      ).toEqual({ amr: ["pwd", "otp"], authTime: AT, level: AssuranceLevel.Aal2 });
  });

  it("drops what it cannot trust, field by field", () => {
    expect(
      authDataAssurance({ assurance: { amr: ["pwd", 7], authTime: "never", level: "aal9" } }),
    ).toEqual({ amr: ["pwd"], authTime: undefined, level: undefined });
  });

  it("carries none without an assurance object", () => {
    expect(authDataAssurance({ actor: {} })).toBeUndefined();
    expect(authDataAssurance(null)).toBeUndefined();
    expect(authDataAssurance({ assurance: "aal3" })).toBeUndefined();
  });
});
