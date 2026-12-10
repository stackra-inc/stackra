/**
 * Stackra file contract:
 * Purpose: `timeout`, the middleware that aborts a request whose response headers have not arrived within a duration
 *          and throws `RequestTimedOutError` for it.
 * Boundary: times the wait for the response, not the body, so a long NDJSON or event stream is not cut once it has
 *           started. The caller's own abort still cancels the request and its body. Built on `AbortController` and
 *           `setTimeout` only (no `AbortSignal.timeout` or `AbortSignal.any`, which Hermes lacks). Place it inside
 *           `retry`, so every attempt gets the full duration. The refusal comes at the deadline whether or not the
 *           transport below honours the abort: the wait for `next` is raced against the deadline itself, so a fetch
 *           that ignores its signal, or loses it, cannot hold the caller past the duration.
 * Runtime: isomorphic
 * Governing contract: ADR 0140 (`unavailable` is retryable); ADR 0260 (clients call through the transport).
 */
import { Duration } from "@stackra/contracts";
import { isRefusal } from "@stackra/errors";

import { RequestTimedOutError } from "#core/errors/request-timed-out.error";
import type { Middleware } from "#core/types/middleware.type";

/**
 * Gives each request `duration` to answer.
 *
 * @example
 * createTransport({ middleware: [retry({ attempts: 2 }), timeout(Duration.seconds(30))] });
 * @throws RangeError when `duration` is not longer than zero.
 */
export function timeout(duration: Duration): Middleware {
  const milliseconds = Duration.toMilliseconds(duration);
  if (!(milliseconds > 0))
    throw new RangeError(`timeout needs a duration above zero, got "${duration}"`);
  return async (request, next) => {
    const controller = new AbortController();
    // Kept for the life of the response, so the caller can still cancel a streaming body.
    if (request.signal.aborted) controller.abort();
    else request.signal.addEventListener("abort", () => controller.abort(), { once: true });
    let timedOut = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    // Rejects at the deadline on its own. Waiting only for `next` to reject after the abort trusts the transport below
    // to honour the signal, and a signal can be lost on the way: the platform's `new Request(request, { signal })`
    // follows `controller.signal` through a weak reference, so once nothing holds the inner request (a fake fetch, or
    // a custom one that keeps only its signal), garbage collection unhooks the abort and the call would hang forever.
    const deadline = new Promise<never>((_, reject) => {
      timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
        reject(
          RequestTimedOutError.create({ timeout: duration }, { cause: controller.signal.reason }),
        );
      }, milliseconds);
    });
    // The loser of the race may still reject later; this keeps that from being reported as unhandled.
    deadline.catch(() => undefined);
    try {
      return await Promise.race([
        next(new Request(request, { signal: controller.signal })),
        deadline,
      ]);
    } catch (error) {
      // The transport's own abort error can win the race; it is refused the same way, with that error as the cause.
      if (timedOut && !isRefusal(error, RequestTimedOutError))
        throw RequestTimedOutError.create({ timeout: duration }, { cause: error });
      throw error;
    } finally {
      clearTimeout(timer);
    }
  };
}
