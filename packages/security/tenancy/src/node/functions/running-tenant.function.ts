/**
 * Stackra file contract:
 * Purpose: `runningTenant()`, the tenant of the running `withTenant` call, which the tenant-owned `postgres` stores
 *          check before any read or write: an argument that names another tenant is refused against it.
 * Boundary: reads `ACTIVE_TENANT` only; a call with no tenant (none entered, or a platform call that entered none) is
 *           refused with `tenant_required`. Row security refuses the same rows besides; this check makes the refusal a
 *           typed one, before the database is reached.
 * Runtime: node
 * Governing contract: ADR 0541 (decision 6); ADR 0210 (decision 3: one tenant context); ADR 0239.
 */
import type { PublicId } from "@stackra/contracts";

import { TenantRequiredError } from "#core/errors/tenant-required.error";
import { ACTIVE_TENANT } from "#node/constants/active-tenant.constant";

/**
 * The running call's tenant id.
 *
 * @throws TenantRequiredError when the call runs in no tenant.
 * @example
 * if (token.tenantId !== runningTenant()) throw TenantScopeMismatchError.create();
 */
export function runningTenant(): PublicId<"scp"> {
  const tenant = ACTIVE_TENANT.getStore();
  if (tenant === undefined) throw TenantRequiredError.create();
  return tenant;
}
