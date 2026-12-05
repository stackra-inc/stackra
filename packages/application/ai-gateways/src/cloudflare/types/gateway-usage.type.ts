/**
 * Stackra file contract:
 * Purpose: `GatewayUsage`, one metered gateway call: the provider, model and region, the tokens in and out, the cost in
 *          whole cents, and whether the stream was cut before it finished (its output then counted from what arrived).
 * Boundary: a type only; counts and ids, never prompt or answer text. The host's meter writes it (`AiMeter`, usage
 *           rows with their payer).
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 29 and 34); ADR 0216 (metering).
 */

/** One metered call. */
export interface GatewayUsage {
  /** The provider key. */
  readonly provider: string;
  /** The model id. */
  readonly model: string;
  /** The data region the route chose. */
  readonly region: string;
  /** The tokens sent to the provider. */
  readonly inputTokens: number;
  /** The tokens the provider answered with. */
  readonly outputTokens: number;
  /** The price of the call in whole cents, rounded up. */
  readonly costCents: number;
  /** True when the stream ended before its finish (aborted, failed or cancelled). */
  readonly cut: boolean;
}
