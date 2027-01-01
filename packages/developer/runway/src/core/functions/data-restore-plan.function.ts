/**
 * Stackra file contract:
 * Purpose: `dataRestorePlan(cluster, request)`, the exact steps to restore ONE database of a Figentra Data cluster to a
 *          NEW name at a point in time (ADR 0544 decision 12): restore the cluster's pgBackRest backup to a scratch data
 *          directory on the scratch node up to `target`, start it on a private port, dump the one database, create the
 *          new database on the live cluster from `template0`, restore the dump into it owned by the database's owner
 *          role, then stop and remove the scratch copy. Restoring to a new name is the default: the live database is
 *          never overwritten, and the switch to the restored copy is a separate, reviewed change.
 * Boundary: pure data; runs nothing. No value is in a step: the admin URL reaches the two steps that need it as the
 *           `$DATABASE_ADMIN_URL` variable, mapped from the NAME the cluster file gives (`admin.secrets.adminUrl`), and is
 *           expanded by the shell on the node at run time. Names are checked so no step can be steered by a request.
 * Runtime: isomorphic
 * Governing contract: ADR 0544 (decision 12; Contract `DatabaseBackups.restorePlan`; proposed, STA-3616, STA-3619);
 *                     ADR 0173 (secrets by name).
 */
import { RunwayInvalidError } from "#core/errors/runway-invalid.error";
import type { DataCluster } from "#core/types/data-cluster.type";
import type { DeployStep } from "#core/types/deploy-step.type";
import type { RestoreRequest } from "#core/types/restore-request.type";

/** The private port the scratch copy listens on. */
const SCRATCH_PORT = 5499;

/** A Postgres name Runway creates: lower case, digits and underscores. */
const NAME = /^[a-z_][a-z0-9_]{0,62}$/;

/** `2026-12-08T10:15:00Z` -> `20261208t101500`. */
function stampOf(target: string): string {
  return target
    .replaceAll(/[^0-9tT]/g, "")
    .toLowerCase()
    .slice(0, 15);
}

/**
 * The steps that restore `request.database` of `cluster` to a new database.
 *
 * @throws RunwayInvalidError when a name is not a plain Postgres name or `target` is not an ISO time.
 * @example
 * dataRestorePlan(euMain, { database: "pay_main_production", target: "2026-12-08T10:15:00Z", scratchNode: "data-hel1-1" });
 * // [{ command: "ssh", args: ["data-hel1-1", "pgbackrest", "--stanza=eu-main", …, "restore"] }, …]
 */
export function dataRestorePlan(cluster: DataCluster, request: RestoreRequest): DeployStep[] {
  if (cluster.driver === "neon")
    throw new RunwayInvalidError(`cluster ${cluster.key}`, [
      { path: "driver", message: `pgBackRest restore planning applies to self-hosted clusters only, not neon` },
    ]);
  const at = Date.parse(request.target);
  const newName =
    request.newName ?? `${request.database}_restored_${stampOf(request.target)}`.slice(0, 63);
  const issues = [
    ...(NAME.test(request.database)
      ? []
      : [{ path: "database", message: "is not a plain Postgres name" }]),
    ...(NAME.test(newName) ? [] : [{ path: "newName", message: "is not a plain Postgres name" }]),
    ...(/^[a-z][a-z0-9-]*$/.test(request.scratchNode)
      ? []
      : [{ path: "scratchNode", message: "is not a node name" }]),
    ...(Number.isNaN(at) ? [{ path: "target", message: "is not an ISO time" }] : []),
  ];
  if (issues.length > 0) throw new RunwayInvalidError("restore request", issues);
  const directory = `/data/restore/${newName}`;
  const dump = `${directory}.dump`;
  const owner = `${request.database}_owner`;
  const admin = { DATABASE_ADMIN_URL: `$${cluster.admin.secrets.adminUrl}` };
  const onScratch = (...args: string[]): DeployStep => ({
    command: "ssh",
    args: [request.scratchNode, ...args],
  });
  return [
    onScratch(
      "sudo",
      "-u",
      "postgres",
      "pgbackrest",
      `--stanza=${cluster.key}`,
      `--pg1-path=${directory}`,
      "--type=time",
      `--target=${new Date(at).toISOString()}`,
      "--target-action=promote",
      "--delta",
      "restore",
    ),
    onScratch(
      "sudo",
      "-u",
      "postgres",
      "pg_ctl",
      "-D",
      directory,
      "-o",
      `-p ${SCRATCH_PORT} -c archive_mode=off`,
      "-w",
      "start",
    ),
    onScratch(
      "sudo",
      "-u",
      "postgres",
      "pg_dump",
      "-p",
      String(SCRATCH_PORT),
      "-Fc",
      "--no-owner",
      "-d",
      request.database,
      "-f",
      dump,
    ),
    {
      command: "sh",
      args: [
        "-c",
        `createdb --maintenance-db="$DATABASE_ADMIN_URL" -T template0 -O ${owner} ${newName}`,
      ],
      env: admin,
    },
    {
      // The dump becomes a script; `\connect` moves psql's admin session to the new database, reusing its host and
      // credentials, so the admin URL is never rewritten or echoed.
      command: "sh",
      args: [
        "-c",
        `{ echo '\\connect ${newName}'; ssh ${request.scratchNode} sudo cat ${dump} | pg_restore --no-owner --role=${owner} -f -; } | psql -X -v ON_ERROR_STOP=1 "$DATABASE_ADMIN_URL"`,
      ],
      env: admin,
    },
    onScratch("sudo", "-u", "postgres", "pg_ctl", "-D", directory, "-m", "fast", "stop"),
    onScratch("sudo", "rm", "-rf", directory, dump),
  ];
}
