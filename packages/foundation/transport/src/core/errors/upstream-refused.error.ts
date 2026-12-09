/**
 * Stackra file contract:
 * Purpose: `UpstreamRefusedError`, the refusal `requireOk` throws when the upstream answered with a 4xx status other than 429: it was
 *          reached and refused this request (bad credentials, a malformed call, a missing resource).
 * Boundary: kind `Internal`, code `upstream_refused`, not retryable: sending the same request again gets the same
 *           answer, and to this service's own caller it is this service's fault, so the 4xx is never passed through.
 *           Its details are the host and the status, never the path, the query or the answer's body.
 * Runtime: isomorphic
 * Governing contract: ADR 0140 (envelope and kinds); ADR 0260 (amendment 2026-12-09, decision O4, STA-3923).
 */
import { ErrorKind, Refusal } from "@stackra/errors";

/** Not retryable: the same request is refused again. */
export class UpstreamRefusedError extends Refusal({
  kind: ErrorKind.Internal,
  retryable: false,
}) {
  /** The host that answered (`api.posthog.com`). */
  host!: string;

  /** The 4xx status it answered with (never 429, which is `UpstreamFailedError`). */
  status!: number;
}
