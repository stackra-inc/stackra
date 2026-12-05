/**
 * Stackra file contract:
 * Purpose: `devPostgresRefusals(root, cwd, postgres, options, deps?)`, every reason a member-mode `stackra dev` run
 *          stops before it starts anything, one line each. With `postgres` (the `--postgres` mode): the members and
 *          containers that still need Docker (`dockerDriverRefusals`), then, when a service member is at or under
 *          `cwd` (so the engine will run), an engine daemon already running with other database settings
 *          (`engineDaemonRefusal`), which this run would restart for every app on the machine (STA-3294, risk R2).
 *          Without it (the default Docker mode): only the daemon check, which refuses a daemon a `--postgres` session
 *          started (review M1). `[]` lets the run go on.
 * Boundary: read-only (runways, manifests, one socket connection, `lsof`, `ps`); starts, stops and writes nothing. No
 *           line carries the password.
 * Runtime: node
 * Governing contract: STA-3294 (question 10: refuse rather than restart; driver containers still need Docker;
 *                     review M1, M4).
 */
import { dockerDriverRefusals } from "#node/dev-postgres/functions/docker-driver-refusals.function";
import { engineDaemonRefusal } from "#node/dev-postgres/functions/engine-daemon-refusal.function";
import type { DevPostgres } from "#node/dev-postgres/types/dev-postgres.type";
import type { EngineDaemonRefusalDeps } from "#node/dev-postgres/types/engine-daemon-refusal-deps.type";
import { doctorNeeds } from "#node/doctor/functions/doctor-needs.function";
import { readDoctorWorkspace } from "#node/doctor/functions/read-doctor-workspace.function";

/**
 * Why this `--postgres` run must not start.
 *
 * @param root - the workspace root.
 * @param cwd - where `stackra dev` runs.
 * @param postgres - the run's checked dev Postgres, or undefined in the default mode.
 * @param options - the dev lane, the `--infra` opt-ins, whether `--no-infra` was given, and whether this is a member
 *                  run turbo started from a root run (`dockerDriverRefusals`).
 * @param deps - the engine daemon probe's machine inputs (`engineDaemonRefusal`), replaced in tests.
 * @returns the refusal lines, or `[]`.
 * @example
 * const refusals = await devPostgresRefusals(root, cwd, postgres, { lane: 0, optIn: [], noInfra: false });
 */
export async function devPostgresRefusals(
  root: string,
  cwd: string,
  postgres: DevPostgres | undefined,
  options: {
    readonly lane: number;
    readonly optIn: readonly string[];
    readonly noInfra: boolean;
    readonly turboMember?: boolean;
  },
  deps: EngineDaemonRefusalDeps = {},
): Promise<string[]> {
  const lines = postgres === undefined ? [] : dockerDriverRefusals(root, cwd, options);
  // Without a service the engine does not run, so no daemon can be restarted.
  if (!doctorNeeds(readDoctorWorkspace(root, cwd)).has("services")) return lines;
  const daemon = await engineDaemonRefusal(postgres, deps);
  return daemon === undefined ? lines : [...lines, daemon];
}
