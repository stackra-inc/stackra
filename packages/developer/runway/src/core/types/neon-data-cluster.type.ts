/**
 * Stackra file contract:
 * Purpose: `NeonDataCluster`, the managed Neon branch of `DataCluster` (`driver: "neon"`).
 * Boundary: type only; no value in it is a secret.
 * Runtime: isomorphic
 * Governing contract: ADR 0544 (decision 5); ADR 0238 (decision 1).
 */
import type { DataCluster } from "#core/types/data-cluster.type";

/** A managed Neon Postgres cluster. */
export type NeonDataCluster = Extract<DataCluster, { readonly driver: "neon" }>;
