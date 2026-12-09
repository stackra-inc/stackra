/**
 * Stackra file contract:
 * Purpose: `DeployDataOptions`, what the data step of `stackra deploy` is asked (`deployData`, STA-3842): the
 *          repository and its parsed root runway, the environment, whether the owner confirmed the data changes,
 *          whether it is a dry run, the job's environment and where the listing goes.
 * Boundary: type only; carries no secret value (credentials are read from `env` by name, by the drivers).
 * Runtime: node
 * Governing contract: ADR 0544 (decision 8); ADR 0352 (decision 3).
 */
import type { RootRunway } from "#core/types/root-runway.type";

/** What one data step is asked. */
export interface DeployDataOptions {
  /** The repository root: the folder of `runway.yaml` and of the `data` folder of cluster files. */
  readonly repository: string;

  /** The parsed root runway (`readRunway`). */
  readonly runway: RootRunway;

  /** The environment the deploy ships to. */
  readonly environment: string;

  /** True when the deploy carries the owner's `--confirm <project>-<environment>`: planned changes are applied. */
  readonly confirmed: boolean;

  /** Plan only: nothing is written, whatever `confirmed` says. */
  readonly dryRun: boolean;

  /** The job's environment (`process.env` by default), where the drivers read credentials by name. */
  readonly env?: Readonly<Record<string, string | undefined>>;

  /** Receives each line of the step's listing. */
  readonly log: (line: string) => void;
}
