/**
 * Stackra file contract:
 * Purpose: `OutboundInit`, what `outboundFetch` takes beside the URL: the platform's `RequestInit` plus the call
 *          site's name, its timeout, its attempts and retry waits, a terminal fetch for tests, and an observer.
 * Boundary: a type only. `signal` is the caller's own cancellation: it is combined with the timeout, never replaced
 *           by it. Every field this type adds has a default in `OUTBOUND_DEFAULTS`; a call site passes the values its
 *           package's configuration holds, never a literal of its own.
 * Runtime: isomorphic
 * Governing contract: ADR 0260 (amendment 2026-12-09: decisions O1 to O5, STA-3923); ADR 0138; ADR 0140.
 */
import type { Duration, RetryPolicy } from "@stackra/contracts";

import type { OutboundObserver } from "#core/types/outbound-observer.type";
import type { Transport } from "#core/types/transport.type";

/** The options of one outbound call. */
export interface OutboundInit extends RequestInit {
  /** The call site's name for observers and metrics (`runtime.jwks`); the host when absent. */
  readonly name?: string;

  /** The time each attempt is given for the response headers; `OUTBOUND_DEFAULTS.timeout` when absent. */
  readonly timeout?: Duration;

  /**
   * Attempts in all for a request that is safe to repeat; `OUTBOUND_DEFAULTS.attempts` when absent, and `1` turns
   * retries off. A `POST` or `PATCH` without an `Idempotency-Key` is sent once whatever this says.
   */
  readonly attempts?: number;

  /** The waits between attempts (`base`, `max`, `jitter`, ...); the transport's 200 ms doubling to 5 s when absent. */
  readonly backoff?: Omit<RetryPolicy, "attempts">;

  /** The terminal fetch; the global `fetch`, read on every call, when absent. Tests pass a fake here. */
  readonly fetch?: Transport;

  /** Told this call's outcome, besides every observer `addOutboundObserver` registered. */
  readonly observe?: OutboundObserver;
}
