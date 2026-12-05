/**
 * Stackra file contract:
 * Purpose: `GatewayUsage`, one metered gateway call: the provider, model and region, the tokens in and out, the cost in
 *          millionths of a cent, whether a count is estimated, and whether the stream was cut before it finished.
 * Boundary: a type only; counts and ids, never prompt or answer text. It carries no payer id: the host's meter adds
 *           it (`tenant` or `customer`, ADR 0538 decision 34) when it writes the usage row.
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
  /** The price of the call in millionths of a cent, exact; the host rounds only when it reports or bills. */
  readonly costMicroCents: number;
  /** True when a count is estimated (`estimateTokens`) because the provider reported none. */
  readonly estimated: boolean;
  /** True when the stream ended before its finish (aborted, failed or cancelled). */
  readonly cut: boolean;
}
