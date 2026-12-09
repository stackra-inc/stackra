/**
 * Stackra file contract:
 * Purpose: `DataTarget`, one data target of an environment's deploy (STA-3842): a Figentra Data cluster and the
 *          `figentra-data` resources whose databases the environment places on it, as `dataTargetsOf` lists them.
 * Boundary: type only; names, never a value.
 * Runtime: isomorphic
 * Governing contract: ADR 0544 (decisions 6 and 8); ADR 0352 (decision 3).
 */

/** One cluster a deploy of the environment plans and, when confirmed, applies. */
export interface DataTarget {
  /** `<environment>/data/<cluster>` (`staging/data/eu-main`), the shape of a deploy target's id. */
  readonly id: string;

  /** The environment the deploy ships to. */
  readonly environment: string;

  /** The cluster key; its file is `<clusters>/<key>.yaml`. */
  readonly cluster: string;

  /** The root runway resources placed on this cluster for the environment, in declaration order. */
  readonly resources: readonly string[];
}
