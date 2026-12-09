/**
 * Stackra file contract:
 * Purpose: `UpstreamFailedError`, the refusal `requireOk` throws when the upstream answered with a 5xx status or 429:
 *          it was reached and failed, or asked to be called later.
 * Boundary: kind `Unavailable`, code `upstream_failed`, retryable (the upstream may recover, or its rate window
 *           reopen). Its details are the
 *           host and the status, never the path, the query or the answer's body.
 * Runtime: isomorphic
 * Governing contract: ADR 0140 (envelope and kinds); ADR 0260 (amendment 2026-12-09, decision O4, STA-3923).
 */
import { ErrorKind, Refusal } from "@stackra/errors";

/** Retryable: an upstream outage may pass. */
export class UpstreamFailedError extends Refusal({
  kind: ErrorKind.Unavailable,
  retryable: true,
}) {
  /** The host that answered (`api.posthog.com`). */
  host!: string;

  /** The status it answered with: 429 or a 5xx. */
  status!: number;
}
