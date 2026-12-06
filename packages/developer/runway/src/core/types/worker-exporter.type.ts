/**
 * Stackra file contract:
 * Purpose: `WorkerExporter`, how Runway asks gen for a Workers service's build: run gen for the member and answer the
 *          facts it wrote (`.stackra/worker/stackra-worker.json`). The CLI injects gen's implementation, as it injects
 *          the Compose exporter, because Runway never imports gen. `CloudflareWorkersProviderDriver.exportWorker` and
 *          `stackra runway workers:export` call it.
 * Boundary: a type only. Runway checks the answer with `WORKER_BUILD_FACTS_SCHEMA` again, so an exporter that drifts
 *           from the agreed shape is refused before anything ships.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decision 2).
 */
import type { WorkerBuildFacts } from "#core/types/worker-build-facts.type";

/**
 * Writes a member's Workers build and answers its facts.
 *
 * @param root - the repository root.
 * @param member - the member folder, relative to `root` (`services/example`).
 */
export type WorkerExporter = (root: string, member: string) => Promise<WorkerBuildFacts>;
