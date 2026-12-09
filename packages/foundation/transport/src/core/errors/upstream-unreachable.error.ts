/**
 * Stackra file contract:
 * Purpose: `UpstreamUnreachableError`, the refusal `outboundFetch` throws when the upstream could not be reached at
 *          all: the name did not resolve, the connection was refused or reset, TLS failed.
 * Boundary: kind `Unavailable`, code `upstream_unreachable`, retryable (the network may come back). Its one detail is
 *           the upstream's host, never the path, the query or a body; the platform's `TypeError` is its `cause`.
 * Runtime: isomorphic
 * Governing contract: ADR 0140 (envelope and kinds); ADR 0260 (amendment 2026-12-09, decision O4, STA-3923).
 */
import { ErrorKind, Refusal } from "@stackra/errors";

/** Retryable: a network failure may pass. */
export class UpstreamUnreachableError extends Refusal({
  kind: ErrorKind.Unavailable,
  retryable: true,
}) {
  /** The host that could not be reached (`api.posthog.com`). */
  host!: string;
}
