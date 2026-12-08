/**
 * Stackra file contract:
 * Purpose: `ProdWatchPlan`, the production watch of one environment as Runway runs it (STA-3695): the Playwright config,
 *          the command that runs it, the environment variables the run gets, how often the timer runs (in minutes and
 *          as a cron line for a scheduled CI workflow) and whether a deploy starts a run.
 * Boundary: type only; `prodWatchPlan` builds it from the root runway, `prodWatchUnits` renders its timer, and the CLI
 *           runs `command` with `env` after a deploy and from `stackra prod-watch run`.
 * Runtime: isomorphic
 * Governing contract: ADR 0184; STA-3695.
 */
import type { RunwayEnvironment } from "#core/enums/runway-environment.enum";

/** The production watch of one environment. */
export type ProdWatchPlan = {
  /** The watched environment. */
  readonly environment: RunwayEnvironment;
  /** The repository-relative Playwright config of the watch. */
  readonly config: string;
  /** The program and arguments that run the watch once, from the repository root. */
  readonly command: readonly [string, ...string[]];
  /** The variables the run gets: `PROD_WATCH_ENV`, the environment's name. The runner adds `PROD_WATCH_STARTED`. */
  readonly env: Readonly<Record<string, string>>;
  /** How often the timer runs, in minutes. */
  readonly everyMinutes: number;
  /** The timer as a five-field cron line, for a scheduled CI workflow (`*\/15 * * * *`). */
  readonly cron: string;
  /** Whether a deploy of this environment starts a run. */
  readonly afterDeploy: boolean;
};
