/**
 * Stackra file contract:
 * Purpose: `createCircuitBreaker(options)`, one provider's circuit breaker: closed, it passes calls and counts failures
 *          in a row; at `failures` it opens and refuses calls (`circuit_open`) for `cooldownMs`; then it is half-open
 *          and lets one trial call through, which closes it on success and opens it again on failure. Every call has a
 *          timeout (`gateway_timeout`) that aborts its signal and counts as a failure; a stream's later failure or
 *          stall is counted through `report`. Only the provider's faults count: the caller's abort, a client error or
 *          a turn the gateway refused before calling does not.
 * Boundary: in memory, per process; the clock is injected so tests drive it. A call refused by the open breaker never
 *           reaches the provider. A slow call that succeeds after the breaker opened does not close it: only the
 *           half-open trial does.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 29: retries, a circuit breaker and fallback order).
 */
import { gatewayFailure } from "#core/functions/gateway-failure.function";
import { isProviderFault } from "#core/functions/is-provider-fault.function";
import type { BreakerState } from "#core/types/breaker-state.type";
import type { CircuitBreaker } from "#core/types/circuit-breaker.type";
import type { CircuitBreakerOptions } from "#core/types/circuit-breaker-options.type";

/**
 * A circuit breaker.
 *
 * @example
 * const breaker = createCircuitBreaker({ failures: 3, cooldownMs: 30_000, timeoutMs: 20_000 });
 * const result = await breaker.run((signal) => model.doGenerate({ ...options, abortSignal: signal }), call.abortSignal);
 */
export function createCircuitBreaker(options: CircuitBreakerOptions): CircuitBreaker {
  const now = options.now ?? Date.now;
  let failures = 0;
  let openedAt: number | undefined;
  let isTrying = false;
  /** Rises each time the breaker opens, so a call that started before cannot close it. */
  let generation = 0;

  const state = (): BreakerState => {
    if (openedAt === undefined) return "closed";
    return now() - openedAt >= options.cooldownMs ? "half_open" : "open";
  };

  const failed = (): void => {
    failures += 1;
    if (openedAt !== undefined || failures >= options.failures) {
      openedAt = now();
      generation += 1;
    }
  };

  const succeeded = (isTrial: boolean, startedIn: number): void => {
    if (openedAt !== undefined && !isTrial) return;
    if (startedIn !== generation && !isTrial) return;
    failures = 0;
    openedAt = undefined;
  };

  return {
    state,
    timeoutMs: options.timeoutMs,
    report(outcome) {
      if (outcome === "failed") failed();
      else if (openedAt === undefined) failures = 0;
    },
    async run(work, outer) {
      const current = state();
      if (current === "open" || (current === "half_open" && isTrying))
        throw gatewayFailure("circuit_open", false);
      const isTrial = current === "half_open";
      const startedIn = generation;
      if (isTrial) isTrying = true;
      const controller = new AbortController();
      let timer: ReturnType<typeof setTimeout> | undefined;
      try {
        const result = await Promise.race([
          work(controller.signal),
          new Promise<never>((_resolve, reject) => {
            timer = setTimeout(() => {
              controller.abort();
              reject(gatewayFailure("gateway_timeout"));
            }, options.timeoutMs);
          }),
        ]);
        succeeded(isTrial, startedIn);
        return result;
      } catch (error) {
        if (isProviderFault(error, outer)) failed();
        throw error;
      } finally {
        clearTimeout(timer);
        if (isTrial) isTrying = false;
      }
    },
  };
}
