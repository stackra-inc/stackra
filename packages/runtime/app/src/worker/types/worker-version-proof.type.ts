/**
 * Stackra file contract:
 * Purpose: `WorkerVersionProof`, where a Workers service reads the version it runs and how it tells Runway: the
 *          version metadata binding and the response header every answer carries, and the route that answers the
 *          version as JSON.
 * Boundary: a type only. The names equal Runway's `WORKER_VERSION` (`x-stackra-version`, `/-/version`); gen copies
 *           them from Runway's facts, so this package imports nothing from Runway.
 * Runtime: worker
 * Governing contract: ADR 0542 (decision 2); ADR 0536 (gate 2: version proof); STA-2786.
 */

/** The version proof of a Workers service. */
export interface WorkerVersionProof {
  /** The `version_metadata` binding (`CF_VERSION_METADATA`). */
  readonly binding: string;

  /** The header every answer carries (`x-stackra-version`). */
  readonly header: string;

  /** The route that answers `{ version }` (`/-/version`). */
  readonly route: string;
}
