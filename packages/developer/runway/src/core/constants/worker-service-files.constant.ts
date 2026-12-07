/**
 * Stackra file contract:
 * Purpose: `WORKER_SERVICE_FILES`, where Runway finds and writes a generated Workers service's files, relative to the
 *          member root: gen's facts (`.stackra/worker/stackra-worker.json`, gen's `WORKER_FILES.facts`), the build
 *          config `stackra runway workers:export` writes for a local bundle (`wrangler.jsonc`: no id, no secret, so
 *          `stackra build` and the `worker` test tier can run `wrangler deploy --dry-run` with no account), and the
 *          deploy config the Workers provider renders with the environment's ids for one upload and removes right
 *          after it (`wrangler.deploy.json`), and the local dev config `stackra dev` writes for a service whose dev
 *          environment runs on Workers (`wrangler.dev.jsonc`, `renderWorkerDevConfig`) with the dev variables file beside
 *          it (`.dev.vars`, where `wrangler dev` reads a Worker's secrets from; removed when `stackra dev` stops).
 * Boundary: data only. Every path sits under the member's gitignored `.stackra/` (ADR 0091 as amended by ADR 0542), so
 *           a rendered id never reaches git. Runway never imports gen: the facts path is held equal to gen's by the
 *           shared facts fixture.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decisions 1 and 2); ADR 0091; STA-3294 (Q10: `stackra dev` on Workers, no Docker).
 */

/** The generated Workers service files Runway reads and writes, relative to the member root. */
export const WORKER_SERVICE_FILES = Object.freeze({
  /** gen's facts, read and checked with `WORKER_BUILD_FACTS_SCHEMA`. */
  facts: ".stackra/worker/stackra-worker.json",
  /** The id-free config a local bundle (`wrangler deploy --dry-run`) and the `worker` test tier read. */
  build: ".stackra/worker/wrangler.jsonc",
  /** The deploy config with the environment's ids, written for one upload and removed after it. */
  deploy: ".stackra/worker/wrangler.deploy.json",
  /** The local `wrangler dev` config `stackra dev` writes for a Workers dev run: no id, no secret, no URL. */
  dev: ".stackra/worker/wrangler.dev.jsonc",
  /** The dev secrets `wrangler dev` reads beside the dev config; written per run, removed when the run stops. */
  devVars: ".stackra/worker/.dev.vars",
} as const);
