/**
 * Stackra file contract:
 * Purpose: `DatabaseRef`, where a driver call acts: the cluster, region and environment keys, the resource key and the
 *          live
 *          database name.
 * Boundary: type only; no value in it is a secret.
 * Runtime: isomorphic
 * Governing contract: ADR 0544 (Contract section; proposed, STA-3616).
 */
import type { RegionKey } from "#core/enums/region-key.enum";

/** One live database. */
export interface DatabaseRef {
  /** The cluster key (`eu-main`). */
  readonly cluster: string;
  /** The region the database is pinned to. */
  readonly region: RegionKey;
  /** The Runway environment (`production`). */
  readonly environment: string;
  /** The root runway's resource key (`main-db`). */
  readonly resource: string;
  /** The live database name (`pay_main_production`). */
  readonly database: string;
}
