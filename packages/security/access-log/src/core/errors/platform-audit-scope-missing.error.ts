/**
 * Stackra file contract:
 * Purpose: `PlatformAuditScopeMissingError`, the refusal `PostgresAuditTrailDriver` throws in a deployed environment
 *          when it has no chain for platform actions (calls in no tenant, STA-3977 F2): `commandAuditScope` is unset
 *          and the tenant registry marks no operations tenant.
 * Boundary: kind `FailedPrecondition` (HTTP 412), not retryable until a scope exists. It is thrown from the driver's
 *           `ready()`, so boot fails before any call runs, and from `record` if the scope disappears later, so a
 *           platform action is refused rather than run unaudited (fail closed). It carries no details. In `dev` and
 *           `test` the driver logs `audit_write_skipped` instead.
 * Runtime: isomorphic
 * Governing contract: ADR 0212 (decisions 1 and 4: every action is audited, fail closed); ADR 0140 (envelope and
 *                     kinds); ADR 0328 (built with `create`); STA-3977.
 */
import { ErrorKind, Refusal } from "@stackra/errors";

/**
 * Mark the platform's operations tenant in the tenant registry, or set `STACKRA_COMMAND_AUDIT_SCOPE` to its id.
 *
 * @example
 * throw PlatformAuditScopeMissingError.create({});
 */
export class PlatformAuditScopeMissingError extends Refusal({
  kind: ErrorKind.FailedPrecondition,
}) {}
