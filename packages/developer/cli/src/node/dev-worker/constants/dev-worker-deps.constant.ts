/**
 * Stackra file contract:
 * Purpose: `DEV_WORKER_DEPS`, the real collaborators of a local Workers dev run (`DevWorkerDeps`): Runway's dev export
 *          with gen injected (`exportWorkerBuilds` with `genWorkerExporter`, environment `dev`), `startDevDatabase`,
 *          `stackra db migrate --env dev` and `stackra db seed --env dev` (the `minimal` profile, the module seeders
 *          the engine boot runs in dev; STA-3793) run in-process with the direct URL set for that one command,
 *          `runProcess`, `startDevCrons`, and a recursive `fs.watch` on the member's sources.
 * Boundary: the migration and the seeding each set `DATABASE_DIRECT_URL` in this process's environment for the one
 *           command and restore the previous value right after, so nothing else in the run sees it; the URL is never
 *           printed. The seeding runs in Node, never in the Worker: the seed list imports the packages' `./testing`
 *           entries, which no Worker bundle carries; a service with no seeders has no seed entry and runs nothing. The
 *           watcher ignores a folder that does not exist.
 * Runtime: node
 * Governing contract: ADR 0542 (decisions 2, 3 and 11); ADR 0159 (decision 2: `stackra db migrate`); STA-3294 (Q10);
 *                     ADR 0190 (seed profiles); STA-3793.
 */
import { existsSync, watch } from "node:fs";

import { DIRECT_DATABASE_URL_VARIABLE, WORKER_DEV_SETTINGS } from "@stackra/runway";
import { exportWorkerBuilds } from "@stackra/runway/node";

import { startDevCrons } from "#node/dev-worker/functions/start-dev-crons.function";
import { startDevDatabase } from "#node/dev-worker/functions/start-dev-database.function";
import type { DevWorkerDeps } from "#node/dev-worker/types/dev-worker-deps.type";
import { runProcess } from "#node/functions/run-process.function";
import { genWorkerExporter } from "#node/runway-deploy/functions/gen-worker-exporter.function";
import type { CliContext } from "#node/types/cli-context.type";

/**
 * Runs the CLI command `args` in-process with `url` as the direct database URL for that one command, and restores the
 * variable's previous value after, so nothing else in the run sees it.
 */
async function withDirectUrl(
  context: CliContext,
  url: string,
  args: readonly string[],
): Promise<number> {
  const before = process.env[DIRECT_DATABASE_URL_VARIABLE];
  process.env[DIRECT_DATABASE_URL_VARIABLE] = url;
  try {
    return await context.cli([...args], context.io);
  } finally {
    if (before === undefined) Reflect.deleteProperty(process.env, DIRECT_DATABASE_URL_VARIABLE);
    else process.env[DIRECT_DATABASE_URL_VARIABLE] = before;
  }
}

/** The real collaborators of `runDevWorker`. */
export const DEV_WORKER_DEPS: DevWorkerDeps = {
  exportBuild: async (root, member, io) => {
    const [row] = await exportWorkerBuilds({
      root,
      environment: WORKER_DEV_SETTINGS.environment,
      member,
      exporter: genWorkerExporter(io),
    });
    if (row === undefined)
      throw new Error(`stackra runway workers:export wrote nothing for ${member}`);
    return row.facts;
  },
  startDatabase: startDevDatabase,
  migrate: (context, url) =>
    withDirectUrl(context, url, ["db", "migrate", "--env", WORKER_DEV_SETTINGS.environment]),
  // the minimal profile, as the engine boot seeds in dev (V7); the ledger skips a seeder that did not change
  seed: (context, url) =>
    withDirectUrl(context, url, [
      "db",
      "seed",
      "--profile",
      "minimal",
      "--env",
      WORKER_DEV_SETTINGS.environment,
    ]),
  runTool: runProcess,
  startCrons: startDevCrons,
  watch: (folder, onChange) => {
    if (!existsSync(folder)) return { close: () => {} };
    const watcher = watch(folder, { recursive: true }, () => onChange());
    return { close: () => watcher.close() };
  },
};
