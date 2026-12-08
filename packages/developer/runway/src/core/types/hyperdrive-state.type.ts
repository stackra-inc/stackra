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
  /** The Cloudflare id of the live configuration. */
  readonly id: string;
  /** The name of the live configuration. */
  readonly name: string;
  /** The database host the configuration points at. */
  readonly originHost: string;
  /** The database name the configuration connects to. */
  readonly database: string;
  /** The login user the configuration connects as. */
  readonly user: string;
  /** The most connections the configuration opens to the origin, when set. */
  readonly originConnectionLimit?: number;
  /** True only on drift: Runway never turns it on. */
  readonly caching: boolean;
}
