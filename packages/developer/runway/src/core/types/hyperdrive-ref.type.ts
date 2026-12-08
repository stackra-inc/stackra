/**
 * Stackra file contract:
 * Purpose: `HyperdriveRef`, a Hyperdrive configuration's id and name; the id is not a secret.
 * Boundary: type only; no value in it is a secret.
 * Runtime: isomorphic
 * Governing contract: ADR 0544 (Contract section; proposed, STA-3616).
 */
/** A Hyperdrive configuration. */
export interface HyperdriveRef {
  /** The Cloudflare id of the Hyperdrive configuration. */
  readonly id: string;
  /** The name of the Hyperdrive configuration. */
  readonly name: string;
}
