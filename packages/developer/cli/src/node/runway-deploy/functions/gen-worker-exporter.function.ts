/**
 * Stackra file contract:
 * Purpose: `genWorkerExporter(io)`, gen's `WorkerExporter` that the CLI injects into Runway (ADR 0542 decision 2): it
 *          runs `stackra gen` on the member folder, which writes the Workers entry, the route table and the facts for a
 *          service an environment sends to Workers, then reads the facts back (`.stackra/worker/stackra-worker.json`)
 *          and checks them with `WORKER_BUILD_FACTS_SCHEMA`, and, for a service on the Hyperdrive database, compiles
 *          MikroORM's entity functions over gen's stand-in (`compileWorkerOrmFunctions`: Workers forbid the `new
 *          Function` MikroORM builds them with, STA-3765). The Workers provider (`exportWorker`) and
 *          `stackra runway workers:export` call it, as do the `cloudflare-wfp` provider and `stackra runway wfp:bundle`
 *          (ADR 0542 amendment of 2026-12-08); Runway never imports gen itself.
 * Boundary: writes only what gen writes under the member; prints gen's lines to `io`. Refuses a member gen refused, and
 *           one gen wrote no facts for (no environment of `runway.yaml` sends it to `cloudflare-workers` or
 *           `cloudflare-wfp`).
 * Runtime: node
 * Governing contract: ADR 0542 (decisions 1 and 2); ADR 0294 (decision 22: gen's refusals print their fix).
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { WORKER_BUILD_FACTS_SCHEMA, WORKER_SERVICE_FILES } from "@stackra/runway";
import type { WorkerExporter } from "@stackra/runway";

import { runGen } from "#node/functions/run-gen.function";
import { compileWorkerOrmFunctions } from "#node/runway-deploy/functions/compile-worker-orm-functions.function";
import type { CliIo } from "#node/types/cli-io.type";

/**
 * gen's Workers exporter, printing gen's lines to `io`.
 *
 * @example
 * const exporter = genWorkerExporter(PROCESS_IO);
 * const facts = await exporter(repositoryRoot, "services/example");
 */
export function genWorkerExporter(io: CliIo): WorkerExporter {
  return async (root, member) => {
    const folder = join(root, member);
    if (!(await runGen(folder, { base: root }, io)))
      throw new Error(`stackra gen refused ${member}: fix what it printed, then export again`);
    const file = join(folder, WORKER_SERVICE_FILES.facts);
    if (!existsSync(file))
      throw new Error(
        `gen wrote no ${WORKER_SERVICE_FILES.facts} for ${member}: send its services to Workers in runway.yaml (destinations.services: cloudflare-workers or cloudflare-wfp, or hosting: cloudflare)`,
      );
    const facts = WORKER_BUILD_FACTS_SCHEMA.parse(JSON.parse(readFileSync(file, "utf8")));
    // after gen, which rewrote the stand-in: the Worker's boot imports what this writes
    await compileWorkerOrmFunctions(folder, io);
    return facts;
  };
}
