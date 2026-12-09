/**
 * Stackra file contract:
 * Purpose: `runDevWorker(context, deps?)`, `stackra dev` in a service whose dev environment runs on Cloudflare Workers
 *          (`DevServiceRuntime.Worker`): the service on local workerd with no Docker. In order: the dev export (gen,
 *          then Runway's build config for environment `dev`, `workerMemberKey` naming the member); the database (the
 *          developer's `DATABASE_URL`, else PGlite), its pending migrations and its `minimal` module seeders over that
 *          direct URL, in Node (the seed list holds `./testing` entries no Worker bundle carries; STA-3793); the dev
 *          config and the dev variables beside the build config (`writeWorkerDevFiles`: the dev secrets, the dev
 *          sign-in variables, the dev values of the Secrets Store secrets a package preset generates
 *          (`devStoreSecrets`: the tenant root key, STA-3671) and the dev run marker `WORKER_DEV_SETTINGS.devRun`
 *          naming the dev database, `pglite`, `postgres` or `none`, by which the Worker's boot seeds the dev owner and keeps PGlite to one session,
 *          STA-3793); the Cron Triggers fired every minute (`startDevCrons`); a watcher that runs the export again
 *          after an edit under `src/` (new actions, routes, queues, migrations reach the running Worker, which
 *          `wrangler dev` reloads); then `wrangler dev` itself (`devWorkerTool`) until it stops. Everything it started
 *          stops with it, and the dev variables file is removed: a pending re-export is cancelled and one already
 *          running is awaited first and writes nothing, so no `.dev.vars` is written again after the removal and no
 *          migration reaches a database that is stopping.
 * Boundary: one service per run: a root `stackra dev` fans out through turbo, and each service member runs this. Never
 *           prints the database URL or a secret. A failed export, database start, migration or seeder stops before the
 *           Worker starts (exit 1, or the step's own code); a failed export after an edit is printed and the running
 *           Worker keeps serving the last good build. The collaborators are `deps` (`DEV_WORKER_DEPS` by default).
 *           The dev run marker goes into `.dev.vars` only, which `wrangler deploy` never reads, so no deployed Worker
 *           carries it (Runway refuses the name as a deployed var or secret too).
 * Runtime: node
 * Governing contract: ADR 0542 (decisions 1 to 4 and 11); ADR 0159 (decision 2); ADR 0525 (dev secrets); STA-2795;
 *                     STA-3294 (Q10: `stackra dev --target worker --no-docker`, read from runway.yaml instead);
 *                     STA-3793 (the dev run marker).
 */
import { rmSync } from "node:fs";
import { join } from "node:path";

import { WORKER_DEV_SETTINGS } from "@stackra/runway";

import { DEV_WORKER_DEFAULTS } from "#node/dev-worker/constants/dev-worker-defaults.constant";
import { DEV_WORKER_DEPS } from "#node/dev-worker/constants/dev-worker-deps.constant";
import { devStoreSecrets } from "#node/dev-worker/functions/dev-store-secrets.function";
import { devWorkerPort } from "#node/dev-worker/functions/dev-worker-port.function";
import { devWorkerTool } from "#node/dev-worker/functions/dev-worker-tool.function";
import { workerMemberKey } from "#node/dev-worker/functions/worker-member-key.function";
import { writeWorkerDevFiles } from "#node/dev-worker/functions/write-worker-dev-files.function";
import type { DevDatabase } from "#node/dev-worker/types/dev-database.type";
import type { DevWorkerDeps } from "#node/dev-worker/types/dev-worker-deps.type";
import { devIssuerEnv } from "#node/dev-issuer/functions/dev-issuer-env.function";
import { devSecretEnv } from "#node/dev-secrets/functions/dev-secret-env.function";
import { workspaceRoot } from "#node/functions/workspace-root.function";
import type { CliContext } from "#node/types/cli-context.type";

/** The message of an error, for a line of output. */
const messageOf = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

/**
 * Serves the Workers service at `context.cwd` on local workerd until the Worker stops.
 *
 * @param context - the dev command's context; `cwd` is the service folder.
 * @param deps - the collaborators; the real ones by default.
 * @returns the exit code: the Worker's own, or the failing step's.
 * @throws CliUsageError when runway.yaml has no Workers member for the service, or no Postgres can be started.
 * @example
 * return runDevWorker(context);
 */
export async function runDevWorker(
  context: CliContext,
  deps: DevWorkerDeps = DEV_WORKER_DEPS,
): Promise<number> {
  const { cwd, io } = context;
  const root = workspaceRoot(cwd);
  const member = workerMemberKey(root, cwd);
  let facts = await deps.exportBuild(root, member, io);

  const secrets = devSecretEnv(cwd);
  const developer = { ...process.env, ...secrets };
  const issuer = await devIssuerEnv(cwd, "service", developer);

  let database: DevDatabase | undefined;
  let varsFile: string | undefined;
  // A holder, since the ticker is replaced from the watcher's callback after an edit.
  const ticker: { crons?: { readonly stop: () => void } | undefined } = {};
  let watcher: { readonly close: () => void } | undefined;
  // The re-export after an edit: its debounce timer, the chain that runs one at a time, and whether the run stopped.
  // A holder, like the ticker, since the watcher's callback and the stop both change it.
  const rerun: {
    timer?: ReturnType<typeof setTimeout> | undefined;
    chain: Promise<void>;
    stopped: boolean;
  } = { chain: Promise.resolve(), stopped: false };
  try {
    if (facts.database !== undefined) {
      database = await deps.startDatabase({ root, memberRoot: cwd, member, env: developer });
      io.out(
        database.source === "pglite"
          ? `dev: ${member}'s database is PGlite in ${join(DEV_WORKER_DEFAULTS.pglite.dataDir, member)} (set DATABASE_URL to use your own Postgres)\n`
          : "dev: the database is the Postgres DATABASE_URL names\n",
      );
      const migrated = await deps.migrate(context, database.url);
      if (migrated !== 0) return migrated;
      // The module seeders the engine boot runs in dev (V7), here in Node; the Worker seeds the dev owner itself.
      const seeded = await deps.seed(context, database.url);
      if (seeded !== 0) return seeded;
    }
    // The dev secrets, the dev sign-in variables, the dev values of the Secrets Store secrets a package preset
    // generates (the tenant root key, STA-3671: no local Secrets Store holds them) and the dev run marker (STA-3793),
    // which names the dev database so the Worker's boot seeds the dev owner, and keeps PGlite (one session) to one
    // connection.
    const { devRun } = WORKER_DEV_SETTINGS;
    const vars: Record<string, string> = {
      ...secrets,
      ...issuer,
      ...devStoreSecrets(root, facts.secrets, { ...secrets, ...issuer }),
      [devRun.variable]:
        database === undefined
          ? devRun.values.none
          : database.source === "pglite"
            ? devRun.values.pglite
            : devRun.values.postgres,
    };
    varsFile = writeWorkerDevFiles(cwd, facts, vars);

    const port = devWorkerPort(root, member);
    const origin = `http://${DEV_WORKER_DEFAULTS.host}:${port}`;
    const cronsOf = (current: typeof facts): string[] => [
      ...new Set(current.crons.map((row) => row.cron)),
    ];
    const startCrons = (): void => {
      ticker.crons?.stop();
      const expressions = cronsOf(facts);
      ticker.crons =
        expressions.length === 0 ? undefined : deps.startCrons({ crons: expressions, origin, io });
    };
    startCrons();

    // After an edit, gen and the export run again, one at a time; the Worker reloads on the files they change.
    const regenerate = async (): Promise<void> => {
      if (rerun.stopped) return;
      try {
        const next = await deps.exportBuild(root, member, io);
        // The Worker stopped while gen ran: write nothing the stop already removed, migrate nothing.
        if (rerun.stopped) return;
        facts = next;
        if (database !== undefined && facts.database !== undefined) {
          const code = await deps.migrate(context, database.url);
          if (code !== 0) io.err(`dev: the migrations stopped with exit ${code}\n`);
          // a seeder an edit added or changed runs now; the ledger skips the rest
          else {
            const seeded = await deps.seed(context, database.url);
            if (seeded !== 0) io.err(`dev: the seeders stopped with exit ${seeded}\n`);
          }
        }
        // a store secret the edit made the Worker read (a package it now installs) gets its dev value too
        Object.assign(vars, devStoreSecrets(root, facts.secrets, vars));
        writeWorkerDevFiles(cwd, facts, vars);
        startCrons();
      } catch (error) {
        io.err(`dev: gen did not finish, the Worker keeps the last build: ${messageOf(error)}\n`);
      }
    };
    watcher = deps.watch(join(cwd, DEV_WORKER_DEFAULTS.watch), () => {
      if (rerun.timer !== undefined) clearTimeout(rerun.timer);
      rerun.timer = setTimeout(() => {
        rerun.chain = rerun.chain.then(regenerate);
      }, DEV_WORKER_DEFAULTS.regenerateDelayMs);
      rerun.timer.unref();
    });

    io.out(`dev: serving ${member} on ${origin} with ${DEV_WORKER_DEFAULTS.label} (no Docker)\n`);
    return await deps.runTool(
      devWorkerTool({
        root,
        memberRoot: cwd,
        port,
        database:
          database === undefined || facts.database === undefined
            ? undefined
            : { binding: facts.database.binding, url: database.url },
      }),
      io,
    );
  } finally {
    rerun.stopped = true;
    if (rerun.timer !== undefined) clearTimeout(rerun.timer);
    watcher?.close();
    // A re-export already running finishes before the files and the database go; it writes nothing now.
    await rerun.chain;
    ticker.crons?.stop();
    if (varsFile !== undefined) rmSync(varsFile, { force: true });
    await database?.stop();
  }
}
