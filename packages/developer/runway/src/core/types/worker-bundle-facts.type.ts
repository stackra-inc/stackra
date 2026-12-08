/**
 * Stackra file contract:
 * Purpose: `WorkerBundleFacts`, the facts of a one-Worker app bundle: the type of `WORKER_BUNDLE_FACTS_SCHEMA`, which
 *          `mergeWorkerBuildFacts` answers and `renderWorkerBundleEntry` and the `cloudflare-wfp` destination read.
 * Boundary: a type only, derived from the schema so the two never drift. Without `members` it is a `WorkerBuildFacts`,
 *           so `renderWorkerBindings` renders a bundle's bindings as it renders one service's.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (amendment of 2026-12-08).
 */
import type { z } from "zod";

import type { WORKER_BUNDLE_FACTS_SCHEMA } from "#core/constants/worker-bundle-facts-schema.constant";

/** The facts of one bundle. */
export type WorkerBundleFacts = z.infer<typeof WORKER_BUNDLE_FACTS_SCHEMA>;
