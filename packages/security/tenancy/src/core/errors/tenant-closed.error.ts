/**
 * Stackra file contract:
 * Purpose: `TenantClosedError`, the refusal of a call whose tenant is closed (`tenant_closed`), for what
 *          `TenantStandingConfig.closed` blocks (by default every call).
 * Boundary: raised by the tenancy step (`TenantStandingCheckDriver`, `RegionGuardDriver`) before anything else runs;
 *           kind `FailedPrecondition` (HTTP 412), not retryable: a closed tenant stays closed until its purge. It carries
 *           no detail.
 * Runtime: isomorphic
 * Governing contract: ADR 0138 (as amended: tenancy is the first step); ADR 0140 (envelope and kinds); STA-3545.
 */
import { ErrorKind, Refusal } from "@stackra/errors";

/**
 * Not retryable: a closed tenant stays closed until its purge.
 *
 * @example
 * throw TenantClosedError.create();
 */
export class TenantClosedError extends Refusal({
  kind: ErrorKind.FailedPrecondition,
  retryable: false,
}) {}
