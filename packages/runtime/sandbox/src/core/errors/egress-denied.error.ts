/**
 * Stackra file contract:
 * Purpose: `EgressDeniedError`, the refusal of the egress gateway for a request its task may not send
 *          (`egress_denied`): a host on the platform floor (private, link-local and cloud metadata addresses, the
 *          platform's own control plane), a host not on the task's allow-list, a scheme other than HTTP(S), a URL it
 *          cannot read, a response past the size cap, or a reference with no policy.
 * Boundary: kind `Forbidden` (HTTP 403), not retryable: the policy holds until the allow-list changes. Its details name
 *           the host and the reason; the gateway writes the denial to the egress audit before it throws.
 * Runtime: isomorphic
 * Governing contract: ADR 0140 (envelope and kinds); ADR 0543 (decision 4).
 */
import { ErrorKind, Refusal } from "@stackra/errors";

import type { EgressDenialReason } from "#contracts/index";

/**
 * Not retryable: the allow-list or the floor refuses the host.
 *
 * @example
 * throw EgressDeniedError.create({ host: "169.254.169.254", reason: "floor" });
 */
export class EgressDeniedError extends Refusal({
  kind: ErrorKind.Forbidden,
  retryable: false,
}) {
  /** The host asked for, or the URL when it could not be read. */
  host!: string;

  /** Why: `floor`, `not_allowed`, `scheme`, `url`, `too_large` or `no_policy`. */
  reason!: EgressDenialReason;
}
