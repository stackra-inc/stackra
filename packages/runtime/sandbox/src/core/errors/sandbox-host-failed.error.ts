/**
 * Stackra file contract:
 * Purpose: `SandboxHostFailedError`, the refusal of a `SandboxHost` call the provider failed (`sandbox_host_failed`):
 *          an API that answered an error, a network failure, a container that would not start, or a driver that
 *          cannot force the sandbox's egress through the gateway.
 * Boundary: kind `Unavailable` (HTTP 503), retryable: a provider fault passes. Its details name the driver and the
 *           operation; the provider's message goes in the cause, never a credential or a file's contents.
 * Runtime: isomorphic
 * Governing contract: ADR 0140 (envelope and kinds); ADR 0543 (decisions 2 to 4).
 */
import { ErrorKind, Refusal } from "@stackra/errors";

/**
 * Retryable: a provider fault usually passes.
 *
 * @example
 * throw SandboxHostFailedError.create({ driver: "daytona", operation: "create" }, { cause: new Error("HTTP 502") });
 */
export class SandboxHostFailedError extends Refusal({
  kind: ErrorKind.Unavailable,
  retryable: true,
}) {
  /** The driver that failed (`docker`, `daytona`, `cloudflare_containers`). */
  driver!: string;

  /** The `SandboxHost` operation that failed. */
  operation!: string;
}
