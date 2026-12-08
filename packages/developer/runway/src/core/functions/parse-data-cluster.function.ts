/**
 * Stackra file contract:
 * Purpose: `parseDataCluster(document, source?)`, the one check of a Figentra Data cluster file against
 *          `DATA_CLUSTER_SCHEMA`: answers the cluster with every `DATA_DEFAULTS` value filled, or throws naming every
 *          invalid path.
 * Boundary: a parsed value in, a parsed value out; reading the YAML file is `readDataCluster`'s (`./node`).
 * Runtime: isomorphic
 * Governing contract: ADR 0544 (decision 5 and "Enforcement"; proposed, STA-3616).
 */
import { DATA_CLUSTER_SCHEMA } from "#core/constants/data-cluster-schema.constant";
import { RunwayInvalidError } from "#core/errors/runway-invalid.error";
import { issuesOf } from "#core/functions/issues-of.function";
import type { DataCluster } from "#core/types/data-cluster.type";

/**
 * The parsed cluster.
 *
 * @param document - the parsed YAML value of the cluster file.
 * @param source - the file path or a description, for the error.
 * @throws RunwayInvalidError naming every invalid path (a parameter outside the allowlist, two etcd members with a
 *         replica, a VIP across locations, a jurisdiction that is not its region's, …).
 * @example
 * const cluster = parseDataCluster(parse(text), "data/eu-main.yaml");
 * cluster.failover.rpoBytes; // 1048576
 */
export function parseDataCluster(document: unknown, source = "data cluster file"): DataCluster {
  const result = DATA_CLUSTER_SCHEMA.safeParse(document);
  if (!result.success) throw new RunwayInvalidError(source, issuesOf(result.error));
  return result.data;
}
