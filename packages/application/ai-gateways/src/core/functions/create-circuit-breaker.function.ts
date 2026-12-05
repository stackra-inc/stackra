/**
 * Stackra file contract:
 * Purpose: `createCircuitBreaker(options)`, one provider's circuit breaker: closed, it passes calls and counts failures
 *          in a row; at `failures` it opens and refuses calls (`circuit_open`) for `cooldownMs`; then it is half-open
 *          and lets one trial call through, which closes it on success and opens it again on failure. Every call has a
 *          timeout (`gateway_timeout`) that aborts its signal and counts as a failure.
 * Boundary: in memory, per process; the clock is injected so tests drive it. A call refused by the open breaker never
 *           reaches the provider.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 29: retries, a circuit breaker and fallback order).
 */
import { gatewayFailure } from "#core/functions/gateway-failure.function";
import type { BreakerState } from "#core/types/breaker-state.type";
import type { CircuitBreaker } from "#core/types/circuit-breaker.type";
import type { CircuitBreakerOptions } from "#core/types/circuit-breaker-options.type";

/**
 * A circuit breaker.
 *
 * @example
 * const breaker = createCircuitBreaker({ failures: 3, cooldownMs: 30_000, timeoutMs: 20_000 });
 * const result = await breaker.run((signal) => model.doGenerate({ ...options, abortSignal: signal }));
 */
export function createCircuitBreaker(options: CircuitBreakerOptions): CircuitBreaker {
  const now = options.now ?? Date.now;
  let failures = 0;
  let openedAt: number | undefined;
  let isTrying = false;

  const state = (): BreakerState => {
    if (openedAt === undefined) return "closed";
    return now() - openedAt >= options.cooldownMs ? "half_open" : "open";
  };

  const failed = (): void => {
    failures += 1;
    if (openedAt !== undefined || failures >= options.failures) openedAt = now();
  };

  return {
    state,
    async run(work) {
      const current = state();
      if (current === "open" || (current === "half_open" && isTrying))
        throw gatewayFailure("circuit_open");
      const isTrial = current === "half_open";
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
        failures = 0;
        openedAt = undefined;
        return result;
      } catch (error) {
        failed();
        throw error;
      } finally {
        clearTimeout(timer);
        if (isTrial) isTrying = false;
      }
    },
  };
}
