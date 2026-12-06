/**
 * Stackra file contract:
 * Purpose: `WorkerExporter`, how Runway asks gen for a Workers service's build: run gen for the member and answer the
 *          facts it wrote (`.stackra/worker/stackra-worker.json`). The CLI injects gen's implementation, as it injects
 *          the Compose exporter, because Runway never imports gen.
 * Boundary: a type only.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decision 2).
 */
import type { WorkerBuildFacts } from "#core/types/worker-build-facts.type";

/** Writes a member's Workers build and answers its facts. */
export type WorkerExporter = (root: string, member: string) => Promise<WorkerBuildFacts>;
