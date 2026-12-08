/**
 * Stackra file contract:
 * Purpose: `HyperdriveState`, a live Hyperdrive configuration as `HyperdriveConfigs.describe` reads it; caching on is
 *          drift.
 * Boundary: type only; no value in it is a secret.
 * Runtime: isomorphic
 * Governing contract: ADR 0544 (Contract section; proposed, STA-3616).
 */
/** One live Hyperdrive configuration; no password is ever read back. */
export interface HyperdriveState {
  readonly id: string;
  readonly name: string;
  readonly originHost: string;
  readonly database: string;
  readonly user: string;
  readonly originConnectionLimit?: number;
  /** True only on drift: Runway never turns it on. */
  readonly caching: boolean;
}
