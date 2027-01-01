/**
 * Stackra file contract:
 * Purpose: `DataCluster`, one parsed Figentra Data cluster file (`DATA_CLUSTER_SCHEMA` with `DATA_DEFAULTS` applied).
 * Boundary: type only; no value in it is a secret.
 * Runtime: isomorphic
 * Governing contract: ADR 0544 (Contract section; proposed, STA-3616); ADR 0544 decision 5; ADR 0238.
 */
import type { z } from "zod";

import type { DATA_CLUSTER_SCHEMA } from "#core/constants/data-cluster-schema.constant";

/** One cluster, every default filled. */
export type DataCluster = z.output<typeof DATA_CLUSTER_SCHEMA>;
