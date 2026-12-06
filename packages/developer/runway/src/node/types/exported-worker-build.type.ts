/**
 * Stackra file contract:
 * Purpose: `ExportedWorkerBuild`, one row `exportWorkerBuilds` answers: the member key and folder, its Worker name in
 *          the environment, gen's checked facts and the build config written.
 * Boundary: a type only; names only, never an id or a value.
 * Runtime: node
 * Governing contract: ADR 0542 (decisions 1 and 2).
 */
import type { WorkerBuildFacts } from "#core/types/worker-build-facts.type";

/** One exported service. */
export interface ExportedWorkerBuild {
  /** The runway member key. */
  readonly member: string;

  /** The member folder, relative to the repository root. */
  readonly path: string;

  /** The Worker name in the environment. */
  readonly worker: string;

  /** gen's checked facts. */
  readonly facts: WorkerBuildFacts;

  /** The build config written, relative to the repository root. */
  readonly build: string;
}
