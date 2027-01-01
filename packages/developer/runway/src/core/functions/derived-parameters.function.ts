/**
 * Stackra file contract:
 * Purpose: `derivedParameters`, the Postgres parameters every Figentra Data cluster needs unless an override says
 *          otherwise (`wal_level: logical`, `archive_timeout` from the backup policy; ADR 0544 decisions 1 and 12).
 * Boundary: pure.
 * Runtime: isomorphic
 * Governing contract: ADR 0544 (decisions 1, 2, 3, 5, 6, 7, 9, 10, 12; Contract; proposed, STA-3616); Pigsty v4.6.
 */
import { RunwayInvalidError } from "#core/errors/runway-invalid.error";
import type { DataCluster } from "#core/types/data-cluster.type";

/** The Postgres parameters every cluster needs, unless an override says otherwise (ADR 0544 decisions 1 and 12). */
export function derivedParameters(cluster: DataCluster): Record<string, string> {
  if (cluster.driver === "neon")
    throw new RunwayInvalidError(`cluster ${cluster.key}`, [
      { path: "driver", message: `Self-hosted Postgres server parameters applies to self-hosted clusters only, not neon` },
    ]);
  return {
    wal_level: "logical",
    archive_timeout: `${cluster.backup.archiveTimeoutSeconds}s`,
  };
}
