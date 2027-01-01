/**
 * Stackra file contract:
 * Purpose: `renderDataCluster(cluster, databases)`, everything `runway data render --cluster <key>` writes for one
 *          Figentra Data cluster (ADR 0544 decision 2, "one source of truth"): the Pigsty inventory
 *          (`pigsty/<key>.yml`, from `renderPigstyInventory`) and the OpenTofu inputs (`data-<key>.auto.tfvars.json`),
 *          the servers, locations, server classes, private addresses, volumes, etcd members, backup bucket and tunnel
 *          host the estate's OpenTofu stack builds. Both drivers of `DatabaseCluster` answer `render` with it.
 * Boundary: pure; no file is written here (the command writes `files`) and no secret is held: the tfvars name the
 *           cluster's vault location, never a value. Keys are sorted so a re-render of an unchanged cluster is
 *           byte-identical and `drift` can compare text.
 * Runtime: isomorphic
 * Governing contract: ADR 0544 (decisions 1, 2, 5; Contract; proposed, STA-3616, STA-3617).
 */
import { RunwayInvalidError } from "#core/errors/runway-invalid.error";
import { dataClusterTfvars } from "#core/functions/data-cluster-tfvars.function";
import { renderPigstyInventory } from "#core/functions/render-pigsty-inventory.function";
import type { ClusterRender } from "#core/types/cluster-render.type";
import type { DataCluster } from "#core/types/data-cluster.type";
import type { DataDatabase } from "#core/types/data-database.type";

/**
 * The rendered files of `cluster` and the databases placed on it.
 *
 * @example
 * for (const file of renderDataCluster(euMain, databases).files) writeFileSync(join(stack, file.path), file.contents);
 */
export function renderDataCluster(
  cluster: DataCluster,
  databases: readonly DataDatabase[],
): ClusterRender {
  if (cluster.driver === "neon")
    throw new RunwayInvalidError(`cluster ${cluster.key}`, [
      { path: "driver", message: `Pigsty and OpenTofu rendering applies to self-hosted clusters only, not neon` },
    ]);
  const inventory = renderPigstyInventory(cluster, databases);
  const tfvars = `${JSON.stringify(dataClusterTfvars(cluster), null, 2)}\n`;
  return {
    inventory,
    tfvars,
    files: [
      { path: `pigsty/${cluster.key}.yml`, contents: inventory },
      { path: `data-${cluster.key}.auto.tfvars.json`, contents: tfvars },
    ],
  };
}
