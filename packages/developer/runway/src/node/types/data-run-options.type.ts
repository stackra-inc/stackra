/**
 * Stackra file contract:
 * Purpose: `DataRunOptions`, what one `runway data` run is asked: action, cluster, environment and the options each
 *          action reads (ADR 0544 decision 8).
 * Boundary: type only; carries no secret value (credentials are read from the job by name).
 * Runtime: node
 * Governing contract: ADR 0544 (decisions 4, 7, 8, 9, 11, 12; proposed, STA-3616); ADR 0473 (decision 3); ADR 0542
 *                     (decision 3); ADR 0173.
 */
import type { DataRoleKind } from "#core/enums/data-role-kind.enum";
import type { CommandRunner } from "#node/types/command-runner.type";
import type { DataAction } from "#node/types/data-action.type";

/** What one `runway data` run is asked. */
export interface DataRunOptions {
  /** The action to run. */
  readonly action: DataAction;
  /** The repository root. */
  readonly root: string;
  /** The environment to run for, such as staging or production. */
  readonly environment: string;
  /** The cluster key (`eu-main`). */
  readonly cluster: string;
  /** The folder of cluster files (`data` by default). */
  readonly clusters?: string;
  /** Limits rotate, archive, drop, migrate and seed to one resource. */
  readonly resource?: string;
  /** The login kinds `rotate` and `apply --rotate` rotate. */
  readonly kinds?: readonly DataRoleKind[];
  /** `rotate --retire`: disable replaced alternates past their grace period instead. */
  readonly retire?: boolean;
  /** The live database name `archive` and `drop` need repeated back before they act. */
  readonly confirm?: string;
  /** The id of the final backup `archive` and `drop` name before they remove a database. */
  readonly finalBackup?: string;
  /** ISO time the final backup ended, checked for freshness before a drop. */
  readonly finalBackupAt?: string;
  /** `switchover --to <node>`. */
  readonly to?: string;
  /** `import`/`drift`: a deployed inventory file. */
  readonly inventory?: string;
  /** `render`: the folder written to (the clusters folder by default). */
  readonly out?: string;
  /** `restore-plan`/`drill`: the point in time and the scratch node. */
  readonly target?: string;
  /** The scratch node a restore drill restores onto. */
  readonly scratchNode?: string;
  /** `seed` in production. */
  readonly productionSafe?: boolean;
  /** The job's environment (process.env by default). */
  readonly env?: Readonly<Record<string, string | undefined>>;
  /** Runs `stackra db migrate|seed`; a test passes a fake. */
  readonly runner?: CommandRunner;
  /** Receives each line of the run's printout. */
  readonly log: (line: string) => void;
}
