/**
 * Stackra file contract:
 * Purpose: `HyperdriveSpec`, one Hyperdrive configuration as declared: its origin through the Access-protected tunnel,
 *          the database and user, the origin connection limit, and `caching: false`.
 * Boundary: type only; no value in it is a secret.
 * Runtime: isomorphic
 * Governing contract: ADR 0544 (Contract section; proposed, STA-3616); ADR 0542 (decision 3).
 */
/** One Hyperdrive configuration; caching is never on (ADR 0542 decision 3). */
export interface HyperdriveSpec {
  /** The configuration's name (`pay-main-production`). */
  readonly name: string;
  /** The tunnel host Hyperdrive reaches (the cluster's `hyperdrive.originHost`). */
  readonly originHost: string;
  /** The NAME of the job variable holding the Access client id. */
  readonly accessClientIdName: string;
  /** The NAME of the job variable holding the Access client secret. */
  readonly accessClientSecretName: string;
  /** The live database name. */
  readonly database: string;
  /** The login alternate Hyperdrive uses (`<db>_hd_a`). */
  readonly user: string;
  /** Hyperdrive's origin connection limit. */
  readonly originConnectionLimit: number;
  /** Always the literal false. */
  readonly caching: false;
}
