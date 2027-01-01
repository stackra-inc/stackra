/**
 * Stackra file contract:
 * Purpose: `HyperdriveSpec`, one Hyperdrive configuration as declared: its origin (either a Cloudflare Access-protected
 *          tunnel host for self-hosted clusters, or a direct public TLS host + port for managed clusters such as Neon),
 *          the database and user, the origin connection limit, and `caching: false`.
 * Boundary: type only; no value in it is a secret.
 * Runtime: isomorphic
 * Governing contract: ADR 0544 (Contract section; proposed, STA-3616); ADR 0542 (decision 3); ADR 0238.
 */
/** One Hyperdrive configuration; caching is never on (ADR 0542 decision 3). */
export interface HyperdriveSpec {
  /** The configuration's name (`pay-main-production`). */
  readonly name: string;
  /** The origin host Hyperdrive reaches (tunnel host for self-hosted, direct Neon endpoint for Neon). */
  readonly originHost: string;
  /** The origin TCP port when connecting directly over public TLS (default 5432 for Neon; omitted for Access tunnels). */
  readonly port?: number;
  /** The NAME of the job variable holding the Access client id (self-hosted tunnel origins only). */
  readonly accessClientIdName?: string;
  /** The NAME of the job variable holding the Access client secret (self-hosted tunnel origins only). */
  readonly accessClientSecretName?: string;
  /** The live database name. */
  readonly database: string;
  /** The login alternate Hyperdrive uses (`<db>_hd_a`). */
  readonly user: string;
  /** Hyperdrive's origin connection limit. */
  readonly originConnectionLimit: number;
  /** Always the literal false. */
  readonly caching: false;
}
