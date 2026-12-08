/**
 * Stackra file contract:
 * Purpose: `SandboxHostUnavailableError`, the refusal of every `SandboxHost` call when the deployment binds no
 *          container sandbox provider (`sandbox_host_unavailable`): the `none` driver's only answer.
 * Boundary: kind `FailedPrecondition` (HTTP 412), not retryable: nothing changes until Runway's config binds a provider
 *           (`sandbox.host`). On-prem and air-gapped installs answer this until a self-hosted VM-isolated driver exists
 *           (ADR 0543 decision 9). Its details name the operation that was asked for.
 * Runtime: isomorphic
 * Governing contract: ADR 0140 (envelope and kinds); ADR 0543 (decisions 3 and 9).
 */
import { ErrorKind, Refusal } from "@stackra/errors";

/**
 * Not retryable: the deployment has no provider until its config names one.
 *
 * @example
 * throw SandboxHostUnavailableError.create({ operation: "create" });
 */
export class SandboxHostUnavailableError extends Refusal({
  kind: ErrorKind.FailedPrecondition,
  retryable: false,
}) {
  /** The `SandboxHost` operation that was refused (`create`, `exec`, …). */
  operation!: string;
}
