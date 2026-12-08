/**
 * Stackra file contract:
 * Purpose: unit tests of `devScopeIdOf` (STA-2829): the seeded dev user's id under the `scp_` prefix, a valid `scp_`
 *          public id, the same on every call.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0206 (amendment of 2026-11-26: the dev issuer); STA-2829.
 */
import { describe, expect, it } from "@stackra/testing";
import { publicId } from "@stackra/validation";

import { devScopeIdOf } from "#node/dev-issuer/functions/dev-scope-id-of.function";

describe(devScopeIdOf, () => {
  it("is the dev user's id under the scp_ prefix, a valid scope id, stable", () => {
    const id = devScopeIdOf("usr_01j9z3k4m5n6p7q8r9s0t1v2w3");
    expect(id).toBe("scp_01j9z3k4m5n6p7q8r9s0t1v2w3");
    expect(publicId("scp").safeParse(id).success).toBe(true);
    expect(devScopeIdOf("usr_01j9z3k4m5n6p7q8r9s0t1v2w3")).toBe(id);
  });
});
