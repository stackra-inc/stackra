/**
 * Stackra file contract:
 * Purpose: `runwayPartOf`, the part of a cluster file Pigsty has no var for; it travels in the inventory's `runway` var
 *          so the inventory round-trips (ADR 0544 decision 4).
 * Boundary: pure; names only, no secret.
 * Runtime: isomorphic
 * Governing contract: ADR 0544 (decisions 1, 2, 3, 5, 6, 7, 9, 10, 12; Contract; proposed, STA-3616); Pigsty v4.6.
 */
import { RunwayInvalidError } from "#core/errors/runway-invalid.error";
import type { DataCluster } from "#core/types/data-cluster.type";

/** The part of a cluster file Pigsty has no var for; it travels in the `runway` var. */
export function runwayPartOf(cluster: DataCluster): Record<string, unknown> {
  if (cluster.driver === "neon")
    throw new RunwayInvalidError(`cluster ${cluster.key}`, [
      { path: "driver", message: `Pigsty inventory round-trip applies to self-hosted clusters only, not neon` },
    ]);
  return {
    driver: cluster.driver,
    pigstyVersion: cluster.pigstyVersion,
    region: cluster.region,
    jurisdiction: cluster.jurisdiction,
    nodes: cluster.nodes,
    admin: cluster.admin,
    etcd: cluster.etcd,
    replication: cluster.replication,
    failsafe: cluster.failover.failsafe,
    pooler: cluster.pooler,
    allowlist: cluster.extensions.allowlist,
    endpoints: cluster.endpoints,
    patroniPort: cluster.patroniPort,
    ...(cluster.hyperdrive === undefined ? {} : { hyperdrive: cluster.hyperdrive }),
    backup: cluster.backup,
    maintenance: cluster.maintenance,
    monitoring: cluster.monitoring,
    deletionProtection: cluster.deletionProtection,
  };
}
