/**
 * Stackra file contract:
 * Purpose: `OUTBOUND_DEFAULTS`, the values `outboundFetch` uses when a call site's configuration names none: the time
 *          a request is given to answer, the shorter time an auth-path request is given, how many attempts a request
 *          that is safe to repeat gets, an AWS SDK client's connection time, and the longest timeout a configuration
 *          may set.
 * Boundary: data only, frozen. A package's configuration field defaults to one of these values: its zod constant
 *           names `OUTBOUND_DEFAULTS.timeout` or `.authTimeout`, and its shape class writes the same value as a literal
 *           (`Duration.seconds(10)`), because gen reads only constant defaults; the schema tests keep the two equal.
 * Runtime: isomorphic
 * Governing contract: ADR 0260 (amendment 2026-12-09: every outbound call through one function, STA-3923).
 */
import { Duration } from "@stackra/contracts";

/** The outbound-call defaults (ADR 0260 amendment 2026-12-09). */
export const OUTBOUND_DEFAULTS = Object.freeze({
  /** A third-party API, a webhook, an export sink, a model endpoint: 10 seconds to send the response headers. */
  timeout: Duration.seconds(10),

  /**
   * A call on the path of an authenticated request or a sign-in (JWKS, OIDC discovery, a token exchange): 5 seconds,
   * because every request waiting behind it waits as long.
   */
  authTimeout: Duration.seconds(5),

  /**
   * Attempts in all for a request that is safe to repeat (`GET`, `HEAD`, `OPTIONS`, `PUT`, `DELETE`, or any request
   * with an `Idempotency-Key`): one retry after a network failure, a timeout, a 429 or a 503. Any other request is
   * sent once, whatever this says.
   */
  attempts: 2,

  /**
   * The time an AWS SDK client gives a connection to open (`awsClientOptions`); the request's own time is `timeout`
   * or the package's configured value.
   */
  connectTimeout: Duration.seconds(3),

  /** The longest timeout a configuration may set: past five minutes a call is a job, not a request. */
  maxTimeout: Duration.minutes(5),
});
