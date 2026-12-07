/**
 * Stackra file contract:
 * Purpose: `TenantSuspendedError`, the refusal of a call whose tenant is suspended (`tenant_suspended`), for what
 *          `TenantStandingConfig.suspended` blocks (by default its actions; its reads still run).
 * Boundary: raised by the tenancy step (`TenantStandingCheckDriver`, `RegionGuardDriver`) before anything else runs;
 *           kind `FailedPrecondition` (HTTP 412), not retryable until the tenant is reinstated. It carries no detail:
 *           the reason for a suspension is the owner's (billing, abuse) and never travels with a call's refusal.
 * Runtime: isomorphic
 * Governing contract: ADR 0138 (as amended: tenancy is the first step); ADR 0140 (envelope and kinds); STA-3545.
 */
import { ErrorKind, Refusal } from "@stackra/errors";

/**
 * Not retryable until the tenant is reinstated.
 *
 * @example
 * throw TenantSuspendedError.create();
 */
export class TenantSuspendedError extends Refusal({
  kind: ErrorKind.FailedPrecondition,
  retryable: false,
}) {}
