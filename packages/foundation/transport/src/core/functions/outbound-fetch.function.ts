/**
 * Stackra file contract:
 * Purpose: `outboundFetch`, the one way Stackra code calls a server it does not run in-process: a third-party API, an
 *          identity provider, a webhook, a model endpoint, an export sink. It takes `fetch`'s arguments plus a name,
 *          a timeout and attempts, and gives every call the same four guarantees: a timeout, the caller's
 *          cancellation, retries only where they are safe, and one catalogued error per failure.
 * Boundary: built from this package's own pieces, never a second copy of them: `createTransport` over `retry` and
 *           `timeout`. So each attempt gets the full timeout for its response headers (a body that has started to
 *           stream is not cut; the caller's signal still cancels it), the caller's `signal` is combined with the
 *           timeout by `timeout`'s listener (the same result as `AbortSignal.any`, which Hermes lacks), and a request
 *           is repeated only when `retry` finds it safe to repeat (an idempotent method or an `Idempotency-Key`) and
 *           the failure transient (a network failure, a timeout, a 429 or a 503, with backoff, capped by
 *           `attempts`). The failures map to: `RequestTimedOutError` (`request_timed_out`) when no answer arrived in
 *           time, `UpstreamUnreachableError` (`upstream_unreachable`) when the network failed, and the platform's own
 *           `AbortError` when the caller aborted, which is not a fault. Any HTTP answer is returned, error statuses
 *           too: the call site reads it, or hands it to `requireOk` for `upstream_failed` or `upstream_refused`. Every
 *           settled call is told to the observers (`addOutboundObserver`, `init.observe`) with its host, never its
 *           path. Plain `Request`, `AbortController` and `setTimeout` only, so it behaves the same on Node, on
 *           Workers, in a browser and on Hermes. The `stackra/no-raw-fetch` lint rule exempts this file only.
 * Runtime: isomorphic
 * Governing contract: ADR 0260 (amendment 2026-12-09: decisions O1 to O5, STA-3923); ADR 0138 (idempotency);
 *                     ADR 0140 (kinds and retryable statuses).
 */
import { isRefusal } from "@stackra/errors";

import { OUTBOUND_DEFAULTS } from "#core/constants/outbound-defaults.constant";
import { OUTBOUND_OBSERVERS } from "#core/constants/outbound-observers.constant";
import { RequestTimedOutError } from "#core/errors/request-timed-out.error";
import { UpstreamUnreachableError } from "#core/errors/upstream-unreachable.error";
import { createTransport } from "#core/functions/create-transport.function";
import { retry } from "#core/functions/retry.function";
import { timeout as timeoutMiddleware } from "#core/functions/timeout.function";
import type { OutboundInit } from "#core/types/outbound-init.type";
import type { OutboundOutcome } from "#core/types/outbound-outcome.type";
import type { Transport } from "#core/types/transport.type";

/** The status from which an answer is reported as `status`, not `ok`. */
const FIRST_ERROR_STATUS = 400;

/**
 * Sends one outbound request with a timeout, the caller's cancellation and safe retries.
 *
 * @example
 * const response = await outboundFetch(`${issuer}/.well-known/openid-configuration`, {
 *   name: "runtime.jwks",
 *   timeout: config.jwksTimeout, // from the package's configuration, OUTBOUND_DEFAULTS.authTimeout by default
 *   headers: { accept: "application/json" },
 *   signal, // the caller's own cancellation, when it has one
 * });
 * @throws RequestTimedOutError when no attempt's response headers arrived within `timeout`.
 * @throws UpstreamUnreachableError when the last attempt failed in the network (DNS, refused, reset, TLS).
 * @throws DOMException named `AbortError` when the caller's `signal` aborted.
 * @throws TypeError when `input` is not a valid absolute URL (a programming error, before anything is sent).
 * @throws RangeError when `timeout` is not above zero or `attempts` is not a whole number of at least 1.
 */
export async function outboundFetch(
  input: string | URL | Request,
  init: OutboundInit = {},
): Promise<Response> {
  const {
    name,
    timeout = OUTBOUND_DEFAULTS.timeout,
    attempts = OUTBOUND_DEFAULTS.attempts,
    backoff,
    fetch: terminal,
    observe,
    ...requestInit
  } = init;
  // Built before anything is sent, so a malformed URL is the caller's TypeError, never `upstream_unreachable`.
  const request = new Request(input, requestInit);
  const host = new URL(request.url).host;
  let sent = 0;
  // Counts every attempt `retry` makes, for the outcome; the global fetch is read per send, so a stub still applies.
  const counted: Transport = (attempt) => {
    sent += 1;
    return terminal === undefined ? globalThis.fetch(attempt) : terminal(attempt);
  };
  const send = createTransport({
    // `retry` outside `timeout`: every attempt gets the full duration (the transport's documented order).
    middleware: [retry({ ...backoff, attempts }), timeoutMiddleware(timeout)],
    fetch: counted,
  });
  const started = Date.now();
  const report = (result: OutboundOutcome["result"], status: number | null): void => {
    const outcome: OutboundOutcome = {
      name: name ?? host,
      method: request.method.toUpperCase(),
      host,
      result,
      status,
      attempts: sent,
      milliseconds: Date.now() - started,
    };
    for (const observer of [...OUTBOUND_OBSERVERS, ...(observe === undefined ? [] : [observe])]) {
      try {
        observer(outcome);
      } catch {
        // An observer is told, never trusted: a broken metric must not fail the call it measures.
      }
    }
  };
  let response: Response;
  try {
    response = await send(request);
  } catch (error) {
    // The caller's own abort first: it is the caller's decision, not an upstream fault, so it stays the platform's
    // AbortError, as `timeout` and `retry` already leave it.
    if (request.signal.aborted) {
      report("aborted", null);
      throw error;
    }
    if (isRefusal(error, RequestTimedOutError)) {
      report("timeout", null);
      throw error;
    }
    // The platform rejects a network failure with a TypeError (Node, Workers, browsers and Hermes alike).
    if (error instanceof TypeError) {
      report("unreachable", null);
      throw UpstreamUnreachableError.create({ host }, { cause: error });
    }
    report("error", null);
    throw error;
  }
  report(response.status >= FIRST_ERROR_STATUS ? "status" : "ok", response.status);
  return response;
}
