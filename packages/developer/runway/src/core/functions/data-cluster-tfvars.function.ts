/**
 * Stackra file contract:
 * Purpose: `dataClusterTfvars`, the OpenTofu inputs of a Figentra Data cluster: servers, locations, classes, private
 *          addresses, volumes, etcd members, backup bucket, tunnel host and the vault location by name (ADR 0544
 *          decision 2).
 * Boundary: pure; no secret: the vault is named, never read.
 * Runtime: isomorphic
 * Governing contract: ADR 0544 (decisions 1, 2, 5; Contract; proposed, STA-3616, STA-3617).
 */
import { RunwayInvalidError } from "#core/errors/runway-invalid.error";
import type { DataCluster } from "#core/types/data-cluster.type";

/**
 * The OpenTofu inputs of `cluster`, as a plain object (snake case, as Tofu variables are named).
 *
 * @example
 * dataClusterTfvars(euMain).nodes[0]; // { name: "data-fsn1-1", role: "primary", location: "fsn1", … }
 */
export function dataClusterTfvars(cluster: DataCluster): Record<string, unknown> {
  if (cluster.driver === "neon")
    throw new RunwayInvalidError(`cluster ${cluster.key}`, [
      { path: "driver", message: `OpenTofu tfvars rendering applies to self-hosted clusters only, not neon` },
    ]);
  return {
    cluster_key: cluster.key,
    region: cluster.region,
    jurisdiction: cluster.jurisdiction,
    pigsty_version: cluster.pigstyVersion,
    postgres_version: cluster.version,
    nodes: cluster.nodes.map((node) => ({
      name: node.name,
      role: node.role,
      location: node.location,
      server_class: node.class,
      private_ip: node.privateIp,
      ...(node.dataVolumeGb === undefined ? {} : { data_volume_gb: node.dataVolumeGb }),
      ...(node.walVolumeGb === undefined ? {} : { wal_volume_gb: node.walVolumeGb }),
    })),
    ...(cluster.admin.node === undefined
      ? {}
      : {
          admin_node: {
            name: cluster.admin.node.name,
            location: cluster.admin.node.location,
            server_class: cluster.admin.node.class,
            private_ip: cluster.admin.node.privateIp,
          },
        }),
    etcd_members: [...cluster.etcd.members],
    // Names only: the vault location the cluster's credentials live in (ADR 0544 decision 7).
    vault: { ...cluster.admin.vault },
    ...(cluster.backup.bucket === undefined ? {} : { backup_bucket: cluster.backup.bucket }),
    ...(cluster.hyperdrive === undefined ? {} : { tunnel_host: cluster.hyperdrive.originHost }),
    endpoints: { ...cluster.endpoints },
    deletion_protection: cluster.deletionProtection,
  };
}
