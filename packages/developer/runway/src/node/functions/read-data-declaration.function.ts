/**
 * Stackra file contract:
 * Purpose: `readDataDeclaration(root, options)`, the declared side of every `runway data` command (ADR 0544 decisions 5
 *          and 6): the cluster file `<clusters>/<key>.yaml` (parsed and defaulted by `parseDataCluster`) and every
 *          root runway resource with `engine: figentra-data` (its `data` block parsed by `parseDataDatabase`), for one
 *          environment.
 * Boundary: reads two kinds of YAML file and nothing else; no value read is a secret (both files hold names only). A
 *           resource whose `data` block is invalid fails here, naming its path, so a plan never runs on half a
 *           declaration.
 * Runtime: node
 * Governing contract: ADR 0544 (decisions 5, 6; proposed, STA-3616).
 */
import { existsSync, readFileSync } from "node:fs";
import { isAbsolute, join } from "node:path";
import { parse } from "yaml";

import { RunwayInvalidError } from "#core/errors/runway-invalid.error";
import { parseDataCluster } from "#core/functions/parse-data-cluster.function";
import { parseDataDatabase } from "#core/functions/parse-data-database.function";
import type { DataDatabase } from "#core/types/data-database.type";
import type { DataDeclaration } from "#core/types/data-declaration.type";
import { DATA_CLUSTERS_FOLDER } from "#node/constants/data-clusters-folder.constant";

/**
 * The cluster `options.cluster` and the databases the root runway declares, for `options.environment`.
 *
 * @param root - the repository root (the folder holding `runway.yaml`).
 * @param options.clusters - the folder of cluster files, relative to `root` or absolute (`data` by default).
 * @throws RunwayInvalidError when the cluster file is missing or invalid, or a `figentra-data` resource is invalid.
 * @example
 * const declared = readDataDeclaration(repo, { cluster: "eu-main", environment: "production" });
 * declared.databases.map((database) => database.resource); // ["main-db"]
 */
export function readDataDeclaration(
  root: string,
  options: { readonly cluster: string; readonly environment: string; readonly clusters?: string },
): DataDeclaration {
  const folder = options.clusters ?? DATA_CLUSTERS_FOLDER;
  const clusterPath = join(
    isAbsolute(folder) ? folder : join(root, folder),
    `${options.cluster}.yaml`,
  );
  if (!existsSync(clusterPath))
    throw new RunwayInvalidError(clusterPath, [
      { path: "", message: `no cluster file for ${options.cluster}` },
    ]);
  const cluster = parseDataCluster(parse(readFileSync(clusterPath, "utf8")), clusterPath);
  if (cluster.key !== options.cluster)
    throw new RunwayInvalidError(clusterPath, [
      { path: "key", message: `is ${cluster.key}, not ${options.cluster}` },
    ]);
  const document = parse(readFileSync(join(root, "runway.yaml"), "utf8")) as {
    resources?: Record<string, { engine?: unknown; data?: unknown } | undefined>;
  } | null;
  const databases: DataDatabase[] = [];
  for (const [resource, entry] of Object.entries(document?.resources ?? {}))
    if (entry?.engine === "figentra-data")
      databases.push(
        parseDataDatabase(resource, entry.data, `runway.yaml resources.${resource}.data`),
      );
  return { cluster, databases, environment: options.environment };
}
