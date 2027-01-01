/**
 * Stackra file contract:
 * Purpose: `SelfHostedDataCluster`, the self-hosted (`pigsty` | `postgres`) branch of `DataCluster`.
 * Boundary: type only; no value in it is a secret.
 * Runtime: isomorphic
 * Governing contract: ADR 0544 (decision 5; proposed, STA-3616).
 */
import type { DataCluster } from "#core/types/data-cluster.type";

/** A self-hosted Postgres cluster (`pigsty` or `postgres`). */
export type SelfHostedDataCluster = Exclude<DataCluster, { readonly driver: "neon" }>;
