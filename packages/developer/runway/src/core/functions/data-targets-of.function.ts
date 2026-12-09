/**
 * Stackra file contract:
 * Purpose: `dataTargetsOf(root, environment)`, the data targets a deploy of `environment` plans before its other
 *          targets (ADR 0544 decision 8, STA-3842): one per Figentra Data cluster that the root runway's
 *          `engine: figentra-data` resources name for the environment (`data.cluster.<environment>`), with those
 *          resources, in declaration order.
 * Boundary: pure; reads the parsed root runway only. Each `data` block is checked by `parseDataDatabase`, so an invalid
 *           one fails here naming its path, before a deploy reads anything. A resource that names no cluster for the
 *           environment is not a target of it.
 * Runtime: isomorphic
 * Governing contract: ADR 0544 (decisions 6 and 8); ADR 0352 (decision 3).
 */
import { parseDataDatabase } from "#core/functions/parse-data-database.function";
import type { DataTarget } from "#core/types/data-target.type";
import type { RootRunway } from "#core/types/root-runway.type";

/**
 * The data targets of `environment`.
 *
 * @throws RunwayInvalidError when a `figentra-data` resource's `data` block is invalid.
 * @example
 * dataTargetsOf(root, "staging"); // [{ id: "staging/data/eu-main", cluster: "eu-main", resources: ["main-db"], … }]
 */
export function dataTargetsOf(root: RootRunway, environment: string): DataTarget[] {
  const byCluster = new Map<string, string[]>();
  for (const [resource, entry] of Object.entries(root.resources ?? {})) {
    if (entry.engine !== "figentra-data") continue;
    const database = parseDataDatabase(
      resource,
      entry.data,
      `runway.yaml resources.${resource}.data`,
    );
    const cluster = database.cluster[environment];
    if (cluster === undefined) continue;
    byCluster.set(cluster, [...(byCluster.get(cluster) ?? []), resource]);
  }
  return [...byCluster].map(([cluster, resources]) => ({
    id: `${environment}/data/${cluster}`,
    environment,
    cluster,
    resources,
  }));
}
