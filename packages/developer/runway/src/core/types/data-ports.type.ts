/**
 * Stackra file contract:
 * Purpose: `DataPorts`, the drivers one `runway data` run acts through: the provisioner of the cluster's databases, the
 *          vault the generated passwords go to, and, when the cluster needs them, the cluster layer (server settings,
 *          restarts) and Hyperdrive (Workers targets).
 * Boundary: type only; the command picks the drivers from the cluster file's `driver` and the job's environment.
 * Runtime: isomorphic
 * Governing contract: ADR 0544 (decision 8; Contract; proposed, STA-3616).
 */
import type { DatabaseCluster } from "#core/ports/database-cluster.port";
import type { DatabaseProvisioner } from "#core/ports/database-provisioner.port";
import type { HyperdriveConfigs } from "#core/ports/hyperdrive-configs.port";
import type { VaultWriter } from "#core/ports/vault-writer.port";

/** The drivers of one run. */
export interface DataPorts {
  /** The driver that creates and changes databases, roles and grants. */
  readonly provisioner: DatabaseProvisioner;
  /** The driver that writes generated secrets to the vault, blind. */
  readonly vault: VaultWriter;
  /** Needed when the plan changes a server setting. */
  readonly cluster?: DatabaseCluster;
  /** Needed when a database serves a Workers target. */
  readonly hyperdrive?: HyperdriveConfigs;
}
