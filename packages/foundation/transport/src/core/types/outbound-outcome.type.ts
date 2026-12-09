/**
 * Stackra file contract:
 * Purpose: `OutboundOutcome`, what an `OutboundObserver` is told about one settled outbound call: the call site's
 *          name, the method and host, how it ended, the status, the attempts and the time it took.
 * Boundary: a type only. It carries the host, never the path, the query, a header or a body, because those can hold
 *           tokens and personal data; a metric label made from it is safe.
 * Runtime: isomorphic
 * Governing contract: ADR 0260 (amendment 2026-12-09, decision O5, STA-3923).
 */

/** One settled outbound call. */
export interface OutboundOutcome {
  /** The call site's name (`runtime.jwks`, `feature_flags.posthog`); the host when the call named none. */
  readonly name: string;

  /** The request method, upper case. */
  readonly method: string;

  /** The upstream's host and port (`auth.figentra.com`), never the path or the query. */
  readonly host: string;

  /**
   * How it ended: `ok` (a 2xx or 3xx answer), `status` (a 4xx or 5xx answer, returned to the caller), `timeout`
   * (`RequestTimedOutError`), `unreachable` (`UpstreamUnreachableError`), `aborted` (the caller's own signal) or
   * `error` (anything else the terminal fetch threw).
   */
  readonly result: "ok" | "status" | "timeout" | "unreachable" | "aborted" | "error";

  /** The answer's HTTP status; `null` when no answer arrived. */
  readonly status: number | null;

  /** How many times the request was sent, the first included. */
  readonly attempts: number;

  /** The time from the first send to the settled answer or failure, in milliseconds. */
  readonly milliseconds: number;
}
