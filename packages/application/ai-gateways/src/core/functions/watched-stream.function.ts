/**
 * Stackra file contract:
 * Purpose: `watchedStream(stream, breaker, outer)`, a provider's stream under its breaker for its whole life: each
 *          idle gap longer than the breaker's timeout fails the stream (`gateway_timeout`) and counts against the
 *          provider, a failure mid-stream counts against it, and a stream that finishes counts as a success; the
 *          caller's own abort counts as nothing.
 * Boundary: passes the parts through unchanged; cancels the provider's stream when the reader stops.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 29).
 */
import { gatewayFailure } from "#core/functions/gateway-failure.function";
import { isProviderFault } from "#core/functions/is-provider-fault.function";
import type { CircuitBreaker } from "#core/types/circuit-breaker.type";

/**
 * The stream, watched.
 *
 * @example
 * return { ...opened, stream: watchedStream(opened.stream, breaker, call.abortSignal) };
 */
export function watchedStream<T>(
  stream: ReadableStream<T>,
  breaker: CircuitBreaker,
  outer: AbortSignal | undefined,
): ReadableStream<T> {
  const reader = stream.getReader();
  let isDone = false;
  const end = (outcome: "ok" | "failed"): void => {
    if (isDone) return;
    isDone = true;
    breaker.report(outcome);
  };
  return new ReadableStream<T>({
    async pull(controller) {
      let timer: ReturnType<typeof setTimeout> | undefined;
      try {
        const next = await Promise.race([
          reader.read(),
          new Promise<never>((_resolve, reject) => {
            timer = setTimeout(() => reject(gatewayFailure("gateway_timeout")), breaker.timeoutMs);
          }),
        ]);
        if (next.done) {
          end("ok");
          controller.close();
        } else controller.enqueue(next.value);
      } catch (error) {
        if (isProviderFault(error, outer)) end("failed");
        else isDone = true;
        await reader.cancel().catch(() => undefined);
        controller.error(error);
      } finally {
        clearTimeout(timer);
      }
    },
    async cancel(reason) {
      isDone = true;
      await reader.cancel(reason).catch(() => undefined);
    },
  });
}
