/**
 * Stackra file contract:
 * Purpose: `DevWorkerDeps`, what `runDevWorker` does through others, so a test drives the whole run with no gen, no
 *          database, no `wrangler` and no timer: the dev export of the service's Workers build, the database start,
 *          the migration and the module seeding over the direct URL, the tool process, the Cron Trigger firing and
 *          the source watcher.
 * Boundary: a type only; `DEV_WORKER_DEPS` holds the real ones.
 * Runtime: node
 * Governing contract: ADR 0542 (decisions 1, 3, 4 and 11); STA-3294 (Q10); STA-3793 (the seeding).
 */
import type { WorkerBuildFacts } from "@stackra/runway";

import type { DevDatabase } from "#node/dev-worker/types/dev-database.type";
import type { CliContext } from "#node/types/cli-context.type";
import type { CliIo } from "#node/types/cli-io.type";
import type { ToolRun } from "#node/types/tool-run.type";

/** The collaborators of a local Workers dev run. */
export type DevWorkerDeps = {
  /** Runs gen and writes the dev build config of `member`; answers gen's checked facts. */
  readonly exportBuild: (root: string, member: string, io: CliIo) => Promise<WorkerBuildFacts>;

  /** The dev database: the developer's URL or PGlite. */
  readonly startDatabase: (options: {
    readonly root: string;
    readonly memberRoot: string;
    readonly member: string;
    readonly env: Readonly<Record<string, string | undefined>>;
  }) => Promise<DevDatabase>;

  /** Applies the service's pending migrations over `url`; answers the exit code. */
  readonly migrate: (context: CliContext, url: string) => Promise<number>;

  /**
   * Runs the service's `minimal` module seeders over `url` in Node, as the engine boot does in dev (STA-3793); answers
   * the exit code (0 for a service with no seeders).
   */
  readonly seed: (context: CliContext, url: string) => Promise<number>;

  /** Runs the tool process until it stops; answers its exit code. */
  readonly runTool: (run: ToolRun, io: CliIo) => Promise<number>;

  /** Fires the Cron Triggers every minute against `origin` until stopped. */
  readonly startCrons: (options: {
    readonly crons: readonly string[];
    readonly origin: string;
    readonly io: CliIo;
  }) => { readonly stop: () => void };

  /** Calls `onChange` after edits under `folder` until closed; nothing when the folder does not exist. */
  readonly watch: (folder: string, onChange: () => void) => { readonly close: () => void };
};
