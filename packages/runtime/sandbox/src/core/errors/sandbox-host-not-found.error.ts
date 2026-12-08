/**
 * Stackra file contract:
 * Purpose: `SandboxHostNotFoundError`, the refusal of a `SandboxHost` call for a sandbox, file, folder or snapshot that
 *          does not exist, was destroyed, or belongs to another tenant (`sandbox_host_not_found`).
 * Boundary: kind `NotFound` (HTTP 404), not retryable. Another tenant's sandbox or snapshot is "not found", never
 *           "forbidden", so its existence does not leak. Its details name what was missing, never file contents.
 * Runtime: isomorphic
 * Governing contract: ADR 0140 (envelope and kinds); ADR 0543 (decisions 2 and 5).
 */
import { ErrorKind, Refusal } from "@stackra/errors";

/**
 * Not retryable: the thing asked for is not there.
 *
 * @example
 * throw SandboxHostNotFoundError.create({ what: "sandbox", id: "sbx_1f2e" });
 */
export class SandboxHostNotFoundError extends Refusal({
  kind: ErrorKind.NotFound,
  retryable: false,
}) {
  /** What was missing: `sandbox`, `file` or `snapshot`. */
  what!: "sandbox" | "file" | "snapshot";

  /** The sandbox or snapshot id, or the path of the file or folder. */
  id!: string;
}
