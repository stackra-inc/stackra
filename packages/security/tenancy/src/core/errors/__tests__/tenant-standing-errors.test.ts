/**
 * Stackra file contract:
 * Purpose: unit tests of `TenantSuspendedError` and `TenantClosedError`: each is a `FailedPrecondition` refusal (HTTP
 *          412), not retryable, with its code (`tenant_suspended`, `tenant_closed`) and no detail in its envelope.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0140 (envelope and kinds); STA-3545.
 */
import { Enum } from "@stackra/contracts";
import { ErrorKind, isRefusal } from "@stackra/errors";
import { describe, expect, it } from "@stackra/testing";

import { TenantClosedError } from "#core/errors/tenant-closed.error";
import { TenantSuspendedError } from "#core/errors/tenant-suspended.error";

describe("tenant standing refusals", () => {
  it.each([
    [TenantSuspendedError, "tenant_suspended"],
    [TenantClosedError, "tenant_closed"],
  ] as const)("%o is a FailedPrecondition refusal with its code and no detail", (type, code) => {
    const refused = type.create();
    expect(isRefusal(refused, type)).toBe(true);
    expect(refused.kind).toBe(ErrorKind.FailedPrecondition);
    expect(refused.code).toBe(code);
    expect(refused.retryable).toBe(false);
    expect(Enum.meta(ErrorKind, refused.kind).httpStatus).toBe(412);
    expect(type.envelope()).toEqual({
      code,
      category: "precondition_failed",
      retryable: false,
    });
  });
});
