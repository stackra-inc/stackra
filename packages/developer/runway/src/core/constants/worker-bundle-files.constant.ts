/**
 * Stackra file contract:
 * Purpose: `WORKER_BUNDLE_FILES`, where Runway writes a one-Worker app bundle, relative to the host service's folder
 *          (the bundle's first service unless the settings name one): the entry module that imports every service's
 *          generated Workers entry, the bundle facts, the build-only wrangler config and the folder wrangler writes the
 *          bundled modules to.
 * Boundary: data only. Every path sits under the host's gitignored `.stackra/` (ADR 0091 as amended by ADR 0542),
 *           beside its own Workers entry, so the bundle resolves `@stackra/app/worker` from the host's dependencies.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decision 1, amendment of 2026-12-08); ADR 0091.
 */

/** The bundle's output paths, relative to the host service's folder. */
export const WORKER_BUNDLE_FILES = {
  /** The bundle's entry module (`createWorkerBundle`). */
  entry: ".stackra/bundle/worker.ts",
  /** The merged facts (`WORKER_BUNDLE_FACTS_SCHEMA`). */
  facts: ".stackra/bundle/stackra-bundle.json",
  /** The build-only wrangler config `wrangler deploy --dry-run` bundles with: no binding, no id. */
  config: ".stackra/bundle/wrangler.build.json",
  /** The folder wrangler writes the bundled modules to. */
  out: ".stackra/bundle/dist",
} as const;
