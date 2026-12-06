/**
 * Stackra file contract:
 * Purpose: `WorkerBuildFacts`, the facts gen writes for a Workers service, as Runway reads them: the type of
 *          `WORKER_BUILD_FACTS_SCHEMA`.
 * Boundary: a type only, derived from the schema so the two never drift.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decision 2).
 */
import type { z } from "zod";

import type { WORKER_BUILD_FACTS_SCHEMA } from "#core/constants/worker-build-facts-schema.constant";

/** The facts of one Workers service. */
export type WorkerBuildFacts = z.infer<typeof WORKER_BUILD_FACTS_SCHEMA>;
