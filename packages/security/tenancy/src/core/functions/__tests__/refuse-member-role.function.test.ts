/**
 * Stackra file contract:
 * Purpose: unit tests of `refuseMemberRole`: with no outside-member roles every role fits; with them, an outside
 *          member holds only one of them and staff hold none, else `external_role_not_allowed`.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0538 (decision 3); ADR 0140.
 */
import { isRefusal } from "@stackra/errors";
import { describe, expect, it } from "@stackra/testing";

import { ExternalRoleNotAllowedError } from "#core/errors/external-role-not-allowed.error";
import { refuseMemberRole } from "#core/functions/refuse-member-role.function";

/** The error `work` throws, or undefined. */
function thrownBy(work: () => void): unknown {
  try {
    work();
  } catch (error) {
    return error;
  }
  return undefined;
}

describe(refuseMemberRole, () => {
  it("lets any role through when there are no outside-member roles", () => {
    expect(thrownBy(() => refuseMemberRole("external", "admin", []))).toBeUndefined();
    expect(thrownBy(() => refuseMemberRole("internal", "parent", []))).toBeUndefined();
  });

  it("keeps outside members to their roles and staff off them", () => {
    expect(thrownBy(() => refuseMemberRole("external", "parent", ["parent"]))).toBeUndefined();
    expect(thrownBy(() => refuseMemberRole("internal", "admin", ["parent"]))).toBeUndefined();
    for (const [kind, role] of [
      ["external", "admin"],
      ["internal", "parent"],
    ] as const) {
      const error = thrownBy(() => refuseMemberRole(kind, role, ["parent"]));
      expect(error).toBeInstanceOf(ExternalRoleNotAllowedError);
      expect(isRefusal(error, ExternalRoleNotAllowedError)).toBe(true);
      expect((error as ExternalRoleNotAllowedError).code).toBe("external_role_not_allowed");
    }
  });
});
