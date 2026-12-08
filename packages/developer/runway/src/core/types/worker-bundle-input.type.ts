/**
 * Stackra file contract:
 * Purpose: `WorkerBundleInput`, one service handed to `mergeWorkerBuildFacts`: its runway member key, its folder
 *          relative to the repository root, the mount it is served under in the bundle and gen's facts of its Workers
 *          build.
 * Boundary: a type only.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (amendment of 2026-12-08).
 */
import type { WorkerBuildFacts } from "#core/types/worker-build-facts.type";

/** One service of a bundle. */
export interface WorkerBundleInput {
  /** The runway member key (`orders`). */
  readonly member: string;

  /** The service folder, relative to the repository root (`services/orders`). */
  readonly folder: string;

  /** The path prefix public requests reach it under; absent takes `/<member>`. */
  readonly mount?: string | undefined;

  /** gen's facts of its Workers build, already checked with `WORKER_BUILD_FACTS_SCHEMA`. */
  readonly facts: WorkerBuildFacts;
}
