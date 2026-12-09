/**
 * Stackra file contract:
 * Purpose: `EgressRefusedError` (`egress_refused`), the refusal of the egress guard for an outbound request it will
 *          not send: a URL it cannot read, a scheme, credentials or port the policy does not allow, a host or resolved
 *          address on the platform floor, a name that does not resolve, a host the policy denies or does not allow, or
 *          too many redirects.
 * Boundary: kind `Forbidden` (HTTP 403), not retryable: the same URL is refused again until its DNS or the policy
 *           changes. Its details are the host (never the path, query or a credential) and the reason. Nothing was
 *           sent when it is thrown, so a refused target answers no status a caller could use to probe a network.
 * Runtime: isomorphic
 * Governing contract: ADR 0546 (decision 1); ADR 0140 (envelope and kinds).
 */
import { ErrorKind, Refusal } from "@stackra/errors";

import type { EgressRefusalReason } from "#core/enums/egress-refusal-reason.enum";

/**
 * Not retryable: the floor or the policy refuses the target.
 *
 * @example
 * throw EgressRefusedError.create({ host: "169.254.169.254", reason: EgressRefusalReason.FloorHost });
 */
export class EgressRefusedError extends Refusal({
  kind: ErrorKind.Forbidden,
  retryable: false,
}) {
  /** The host asked for; empty when the URL could not be read. */
  host!: string;

  /** Why it was refused. */
  reason!: EgressRefusalReason;
}
