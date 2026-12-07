/**
 * Stackra file contract:
 * Purpose: `DEV_WORKER_DEPS`, the real collaborators of a local Workers dev run (`DevWorkerDeps`): Runway's dev export
 *          with gen injected (`exportWorkerBuilds` with `genWorkerExporter`, environment `dev`), `startDevDatabase`,
 *          `stackra db migrate --env dev` run in-process with the direct URL set for that one command, `runProcess`,
 *          `startDevCrons`, and a recursive `fs.watch` on the member's sources.
 * Boundary: the migration sets `DATABASE_DIRECT_URL` in this process's environment for the one command and restores the
 *           previous value right after, so nothing else in the run sees it; the URL is never printed. The watcher
 *           ignores a folder that does not exist.
 * Runtime: node
 * Governing contract: ADR 0542 (decisions 2, 3 and 11); ADR 0159 (decision 2: `stackra db migrate`); STA-3294 (Q10).
 */
import { existsSync, watch } from "node:fs";

import { DIRECT_DATABASE_URL_VARIABLE, WORKER_DEV_SETTINGS } from "@stackra/runway";
import { exportWorkerBuilds } from "@stackra/runway/node";

import { startDevCrons } from "#node/dev-worker/functions/start-dev-crons.function";
import { startDevDatabase } from "#node/dev-worker/functions/start-dev-database.function";
import type { DevWorkerDeps } from "#node/dev-worker/types/dev-worker-deps.type";
import { runProcess } from "#node/functions/run-process.function";
import { genWorkerExporter } from "#node/runway-deploy/functions/gen-worker-exporter.function";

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
  migrate: async (context, url) => {
    const before = process.env[DIRECT_DATABASE_URL_VARIABLE];
    process.env[DIRECT_DATABASE_URL_VARIABLE] = url;
    try {
      return await context.cli(
        ["db", "migrate", "--env", WORKER_DEV_SETTINGS.environment],
        context.io,
      );
    } finally {
      if (before === undefined) Reflect.deleteProperty(process.env, DIRECT_DATABASE_URL_VARIABLE);
      else process.env[DIRECT_DATABASE_URL_VARIABLE] = before;
    }
  },
  runTool: runProcess,
  startCrons: startDevCrons,
  watch: (folder, onChange) => {
    if (!existsSync(folder)) return { close: () => {} };
    const watcher = watch(folder, { recursive: true }, () => onChange());
    return { close: () => watcher.close() };
  },
};
