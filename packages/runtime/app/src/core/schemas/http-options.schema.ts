/**
 * Stackra file contract:
 * Purpose: `HttpOptions`, the shape of `HttpConfig`: the largest request body, in bytes, a generated HTTP adapter
 *          reads before any guard runs (a larger one is answered 413), the drain deadline, in seconds: how long a
 *          stopping server waits for its calls in flight before it shuts down anyway, and the load-shedding bulkhead:
 *          how many calls run at once, how many more may queue and for how long, before a call is answered 503
 *          (`AppOverloadedError`), how long a request body may take to arrive (a slower one is answered 408, so a
 *          slow upload never holds a bulkhead place for long), and the trusted proxy header a client's address is read
 *          from (STA-3968).
 * Boundary: a shape class; it registers this package's own schema (`HTTP_CONFIG_SCHEMA`) when the module loads.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decisions 19 and 26); ADR 0237 (STA-2577 note: raw adapters); ADR 0143 (decision 3:
 *                     draining timeouts); ADR 0140 (`Unavailable` is 503); STA-1467 (load shedding); ADR 0217
 *                     (amendment of 2026-12-09: the client address, STA-3968).
 */
import { Int, registerSchemas, Schema } from "@stackra/validation";

import { HTTP_CONFIG_SCHEMA } from "#core/constants/http-config-schema.constant";

/**
 * The HTTP adapter settings.
 *
 * @example
 * export class HttpConfig extends BaseHttpConfig {
 *   override maxBodyBytes = 5_242_880;
 * }
 */
export class HttpOptions extends Schema {
  /** The largest request body read, in bytes (1 to 100 MiB; 1 MiB by default). */
  @Int({
    min: 1,
    max: 104_857_600,
  })
  maxBodyBytes = 1_048_576;

  /**
   * How long `drain()` waits for calls in flight, in seconds (1 to 600; 20 by default, inside the 30-second grace a
   * container platform gives before SIGKILL, leaving the rest for the shutdown hooks).
   */
  @Int({
    min: 1,
    max: 600,
  })
  drainTimeoutSeconds = 20;

  /**
   * How many calls one instance runs at once; a call past it queues (0 to 1,000,000; 1024 by default). 0 turns load
   * shedding off: every call runs at once, however many there are.
   */
  @Int({
    min: 0,
    max: 1_000_000,
  })
  maxConcurrentCalls = 1024;

  /**
   * How many calls may wait for a place once `maxConcurrentCalls` run; a call past it is answered 503 at once (0 to
   * 1,000,000; 1024 by default).
   */
  @Int({
    min: 0,
    max: 1_000_000,
  })
  maxQueuedCalls = 1024;

  /**
   * How long a queued call waits for a place before it is answered 503, in milliseconds (0 to 60,000; 5000 by
   * default, so a burst rides out and a sustained overload answers fast instead of timing out at the gateway).
   */
  @Int({
    min: 0,
    max: 60_000,
  })
  maxQueueWaitMs = 5000;

  /**
   * How long a generated HTTP adapter waits for a request body to arrive in full, in milliseconds, once the call holds
   * its bulkhead place; a body slower than that is answered 408 (`request_timeout`) before any guard runs (0 to
   * 600,000; 30,000 by default). 0 turns the deadline off, leaving slow uploads to the gateway's own body timeout.
   */
  @Int({
    min: 0,
    max: 600_000,
  })
  bodyReadTimeoutMs = 30_000;

  /**
   * The request header the host's own proxy writes the client's address in, lower case (`x-real-ip`, or
   * `x-forwarded-for`, whose right-most entry is read), set only when every request passes that proxy, which overwrites
   * a client's copy; empty (the default) reads none, and the socket's peer address is the client. A Worker reads
   * Cloudflare's `CF-Connecting-IP` without it. An edge-signed address (`stackra-forwarded-client`) wins over both.
   * The action pipeline keys an anonymous caller's rate limits by the address (STA-3968).
   */
  clientAddressHeader = "";
}

registerSchemas([[HttpOptions, HTTP_CONFIG_SCHEMA]]);
