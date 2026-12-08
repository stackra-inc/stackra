/**
 * Stackra file contract:
 * Purpose: `readDataLive(declared, ports)`, the live side of `runway data plan`, `apply`, `status` and `drift` (ADR
 *          0544 decision 8): the cluster's state from `DatabaseCluster.inspect`, each declared database's state from
 *          `DatabaseProvisioner.describe`, and each declared Hyperdrive configuration from `HyperdriveConfigs.describe`.
 *          Which databases are declared is `declaredSpecs`'s.
 * Boundary: reads only, through the ports; writes nothing. A cluster that cannot be inspected leaves `cluster` absent
 *           (its settings are then planned from unknown) instead of failing the plan; a database whose declaration is
 *           invalid is skipped here, and `planData` reports it. No value read is a secret.
 * Runtime: isomorphic
 * Governing contract: ADR 0544 (decision 8; proposed, STA-3616).
 */
import { declaredSpecs } from "#core/functions/declared-specs.function";
import type { ClusterState } from "#core/types/cluster-state.type";
import type { DataDeclaration } from "#core/types/data-declaration.type";
import type { DataLive } from "#core/types/data-live.type";
import type { DataPorts } from "#core/types/data-ports.type";
import type { DatabaseState } from "#core/types/database-state.type";
import type { HyperdriveState } from "#core/types/hyperdrive-state.type";

/**
 * The live state of what `declared` declares.
 *
 * @example
 * const live = await readDataLive(declared, { provisioner, vault, cluster, hyperdrive });
 * const plan = planData(declared, live);
 */
export async function readDataLive(
  declared: DataDeclaration,
  ports: Pick<DataPorts, "provisioner" | "cluster" | "hyperdrive">,
): Promise<DataLive> {
  let cluster: ClusterState | undefined;
  if (ports.cluster !== undefined)
    try {
      cluster = await ports.cluster.inspect(declared.cluster);
    } catch {
      // Unreachable or refused: plan the settings from unknown rather than fail the whole plan.
      cluster = undefined;
    }
  const databases: Record<string, DatabaseState> = {};
  const hyperdrive: Record<string, HyperdriveState | null> = {};
  for (const specs of declaredSpecs(declared)) {
    const { cluster: key, region, environment, resource, database } = specs.database;
    databases[database] = await ports.provisioner.describe({
      cluster: key,
      region,
      environment,
      resource,
      database,
    });
    if (specs.hyperdrive !== undefined && ports.hyperdrive !== undefined)
      hyperdrive[specs.hyperdrive.name] = await ports.hyperdrive.describe(specs.hyperdrive.name);
  }
  return { ...(cluster === undefined ? {} : { cluster }), databases, hyperdrive };
}
