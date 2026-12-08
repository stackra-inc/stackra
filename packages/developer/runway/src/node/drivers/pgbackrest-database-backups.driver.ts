/**
 * Stackra file contract:
 * Purpose: `PgbackrestDatabaseBackupsDriver`, the `pgbackrest` driver of the `DatabaseBackups` port (ADR 0544 decision
 *          12): reads the cluster's repository with `pgbackrest --stanza=<key> info --output=json` for `status` (last
 *          full and differential backup, oldest and newest restore points, archive health), creates the stanza when it
 *          is missing (`stanza-create`; Pigsty creates it at install, so this normally answers `unchanged`), and
 *          answers `restorePlan` with the pure `dataRestorePlan`. It runs on a data node or the admin node, where
 *          pgBackRest's configuration (rendered by Pigsty from the inventory) and the repository's cipher are.
 * Boundary: every command goes through the injected `CommandRunner` (a fake in tests), as the `postgres` OS user, with
 *           no secret on its command line: pgBackRest reads the R2 keys and cipher passphrase from its own root-only
 *           configuration. The restore drill is the scheduled job of the backups lane (STA-3619): it needs a scratch
 *           node built and destroyed around it, so this driver refuses `drill` with a pointer there instead of
 *           guessing. The last drill's time is read from the drill job's marker file when present.
 * Runtime: node
 * Governing contract: ADR 0544 (decision 12; Contract; proposed, STA-3616, STA-3619); ADR 0263.
 */
import { Driver } from "@stackra/container";

import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import { dataRestorePlan } from "#core/functions/data-restore-plan.function";
import { DatabaseBackups } from "#core/ports/database-backups.port";
import type { BackupStatus } from "#core/types/backup-status.type";
import type { DataCluster } from "#core/types/data-cluster.type";
import type { DeployStep } from "#core/types/deploy-step.type";
import type { DrillReport } from "#core/types/drill-report.type";
import type { DrillRequest } from "#core/types/drill-request.type";
import type { EnsureOutcome } from "#core/types/ensure-outcome.type";
import type { RestoreRequest } from "#core/types/restore-request.type";
import { runProgram } from "#node/functions/run-program.function";
import type { CommandRunner } from "#node/types/command-runner.type";

/** The file the drill job writes its last success time to (ISO, one line). */
const DRILL_MARKER = "/var/lib/runway/data-drill-last";

/** One stanza as `pgbackrest info --output=json` answers it. */
interface InfoStanza {
  readonly name?: unknown;
  readonly status?: { readonly code?: unknown };
  readonly backup?: readonly {
    readonly type?: unknown;
    readonly timestamp?: { readonly start?: unknown; readonly stop?: unknown };
  }[];
  readonly archive?: readonly { readonly min?: unknown; readonly max?: unknown }[];
}

/** A Unix time in seconds as ISO, or undefined. */
function isoOf(seconds: unknown): string | undefined {
  return typeof seconds === "number" ? new Date(seconds * 1000).toISOString() : undefined;
}

/**
 * Backups through pgBackRest.
 *
 * @example
 * const backups = new PgbackrestDatabaseBackupsDriver();
 * const status = await backups.status(euMain); // { lastFull: "2026-12-06T01:00:04.000Z", archiveOk: true, … }
 */
export class PgbackrestDatabaseBackupsDriver extends Driver(DatabaseBackups) {
  /** The driver's name. */
  readonly driver: string = "pgbackrest";

  /** Runs one command; a test passes a fake. */
  readonly runner: CommandRunner;

  /**
   * @param options.runner - the command runner (`runProgram` by default).
   */
  constructor(options: { readonly runner?: CommandRunner } = {}) {
    super();
    this.runner = options.runner ?? runProgram;
  }

  /** Creates the stanza when the repository does not hold it. */
  override async ensureStanza(cluster: DataCluster): Promise<EnsureOutcome> {
    if ((await this.info(cluster)) !== undefined) return { status: "unchanged", steps: [] };
    await this.runner(
      "sudo",
      ["-u", "postgres", "pgbackrest", `--stanza=${cluster.key}`, "stanza-create"],
      {},
    );
    return { status: "created", steps: [`pgbackrest --stanza=${cluster.key} stanza-create`] };
  }

  /** Last full and differential, the restore window, archive health and the last drill. */
  override async status(cluster: DataCluster): Promise<BackupStatus> {
    const stanza = await this.info(cluster);
    if (stanza === undefined) return { archiveOk: false };
    const backups = stanza.backup ?? [];
    const last = (type: string): string | undefined =>
      // oxlint-disable-next-line unicorn/no-array-reverse -- reverses a copy built here; toReversed is ES2023 and the base lib is ES2022
      isoOf([...backups].reverse().find((backup) => backup.type === type)?.timestamp?.stop);
    const oldest = isoOf(backups[0]?.timestamp?.start);
    const newest = isoOf(backups.at(-1)?.timestamp?.stop);
    let lastDrill: string | undefined;
    try {
      lastDrill = (await this.runner("cat", [DRILL_MARKER], {})).trim() || undefined;
    } catch {
      lastDrill = undefined;
    }
    const lastFull = last("full");
    const lastDiff = last("diff");
    return {
      ...(lastFull === undefined ? {} : { lastFull }),
      ...(lastDiff === undefined ? {} : { lastDiff }),
      // pgBackRest reports code 0 when the stanza and its WAL archive are healthy.
      archiveOk: stanza.status?.code === 0 && (stanza.archive?.length ?? 0) > 0,
      ...(oldest === undefined ? {} : { oldestRestorePoint: oldest }),
      ...(newest === undefined ? {} : { newestRestorePoint: newest }),
      ...(lastDrill === undefined ? {} : { lastDrill }),
    };
  }

  /** Refused here: the drill is the backups lane's scheduled job on the admin node (STA-3619). */
  override async drill(cluster: DataCluster, request: DrillRequest): Promise<DrillReport> {
    throw new RunwayUnresolvedError(
      `cluster ${cluster.key}: the restore drill onto ${request.scratchNode} runs as the admin node's scheduled job (STA-3619); follow restorePlan's steps by hand meanwhile`,
    );
  }

  /** The restore steps; data only. */
  override restorePlan(cluster: DataCluster, request: RestoreRequest): readonly DeployStep[] {
    return dataRestorePlan(cluster, request);
  }

  /** The stanza's entry, or undefined when the repository does not know it. */
  private async info(cluster: DataCluster): Promise<InfoStanza | undefined> {
    const out = await this.runner(
      "sudo",
      ["-u", "postgres", "pgbackrest", `--stanza=${cluster.key}`, "info", "--output=json"],
      {},
    );
    let parsed: unknown;
    try {
      parsed = JSON.parse(out);
    } catch {
      throw new RunwayUnresolvedError(`pgbackrest info for ${cluster.key} answered no JSON`);
    }
    return Array.isArray(parsed)
      ? (parsed as InfoStanza[]).find(
          (stanza) => stanza.name === cluster.key && stanza.status?.code !== 1,
        )
      : undefined;
  }
}
