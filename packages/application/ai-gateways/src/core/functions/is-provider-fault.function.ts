/**
 * Stackra file contract:
 * Purpose: `isProviderFault(error, signal)`, whether a failed call counts against its provider: not when the caller
 *          aborted it, and not when the gateway marked the error as no fault of the provider (`gatewayFailure(code,
 *          false)`); any other error counts.
 * Boundary: pure.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 29).
 */

/**
 * Whether `error` counts against the provider.
 *
 * @example
 * if (isProviderFault(error, call.abortSignal)) breaker.report("failed");
 */
export function isProviderFault(error: unknown, signal?: AbortSignal | undefined): boolean {
  if (signal?.aborted === true) return false;
  return !(
    typeof error === "object" &&
    error !== null &&
    (error as { fault?: unknown }).fault === false
  );
}
