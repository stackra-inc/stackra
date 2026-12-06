/**
 * Stackra file contract:
 * Purpose: unit tests of `runningTenant`: the tenant of the running call, and `tenant_required` outside one or in a
 *          platform call that entered none.
 * Boundary: test only; it enters `ACTIVE_TENANT` directly, as `withTenant` does.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0541 (decision 6).
 */
import type { PublicId } from "@stackra/contracts";
import { isRefusal } from "@stackra/errors";
import { describe, expect, it } from "@stackra/testing";

import { TenantRequiredError } from "#core/errors/tenant-required.error";
import { ACTIVE_TENANT } from "#node/constants/active-tenant.constant";
import { runningTenant } from "#node/functions/running-tenant.function";

const TENANT = "scp_01j9z3k4m5n6p7q8r9s0t1v2a1" as PublicId<"scp">;

/** The refusal `work` throws. */
function refusalOf(work: () => unknown): unknown {
  try {
    work();
  } catch (error) {
    return error;
  }
  return undefined;
}

describe(runningTenant, () => {
  it("answers the running call's tenant", () => {
    expect(ACTIVE_TENANT.run(TENANT, runningTenant)).toBe(TENANT);
  });

  it("refuses outside a tenant's call", () => {
    expect(isRefusal(refusalOf(runningTenant), TenantRequiredError)).toBe(true);
  });

  it("refuses a platform call that entered no tenant inside a tenant's", () => {
    const refused = ACTIVE_TENANT.run(TENANT, () =>
      ACTIVE_TENANT.run(undefined, () => refusalOf(runningTenant)),
    );
    expect(isRefusal(refused, TenantRequiredError)).toBe(true);
  });
});
