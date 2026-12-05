/**
 * Stackra file contract:
 * Purpose: `engineDaemonRefusal(postgres, deps?)`, the one line a `stackra dev --postgres` run stops with when an engine
 *          daemon already runs with other database settings, or undefined when the run may go on. The daemon reads its
 *          external Postgres settings only when it starts, there is one daemon per machine, and an engine client whose
 *          settings differ from the running daemon's restarts it for every app on the machine (STA-3294, risk R2). So:
 *          no daemon on the run's socket (`engineDaemonSocket`) goes on, and the client will start one with this
 *          run's settings; a daemon holding exactly this run's four settings (`devPostgresEngineEnv`, an earlier
 *          `--postgres` run's, or a sibling member's started a moment ago) goes on, since the client finds nothing to
 *          change; any other daemon, or one whose settings cannot be read, refuses, naming its process id.
 * Boundary: read-only: one connection to the socket, `lsof` and `ps` (or `/proc`) through `deps`; it never stops,
 *           restarts or starts a daemon. The line names the daemon and the two ways out, never the password or any
 *           other setting value.
 * Runtime: node
 * Governing contract: STA-3294 (question 10, risk R2: refuse rather than restart the machine's shared daemon).
 */
import { ENGINE_POSTGRES_SETTINGS } from "#node/dev-postgres/constants/engine-postgres-settings.constant";
import { devPostgresEngineEnv } from "#node/dev-postgres/functions/dev-postgres-engine-env.function";
import type { DevPostgres } from "#node/dev-postgres/types/dev-postgres.type";
import type { EngineDaemonRefusalDeps } from "#node/dev-postgres/types/engine-daemon-refusal-deps.type";
import { engineDaemonSettings } from "#node/engine/functions/engine-daemon-settings.function";
import { engineDaemonSocket } from "#node/engine/functions/engine-daemon-socket.function";
import { socketAnswers } from "#node/engine/functions/socket-answers.function";
import { socketHolder } from "#node/engine/functions/socket-holder.function";

/**
 * Why this `--postgres` run must not start, or undefined when it may.
 *
 * @param postgres - the run's checked dev Postgres.
 * @param deps - the machine's inputs; each defaults to the real one.
 * @returns the refusal line, or undefined.
 * @example
 * await engineDaemonRefusal(postgres);
 * // "stackra dev --postgres: an engine daemon is already running (pid 85780) without this Postgres, …"
 */
export async function engineDaemonRefusal(
  postgres: DevPostgres,
  deps: EngineDaemonRefusalDeps = {},
): Promise<string | undefined> {
  const socket = (deps.socket ?? engineDaemonSocket)();
  // No home or cache folder: the engine cannot place a socket either, so no daemon can be reached to restart.
  if (socket === undefined) return undefined;
  if ((await (deps.answers ?? socketAnswers)(socket)) === "no") return undefined;
  const pid = (deps.holder ?? socketHolder)(socket);
  const held = pid === undefined ? undefined : (deps.settings ?? engineDaemonSettings)(pid);
  const wanted = devPostgresEngineEnv(postgres);
  // Exactly this run's settings: the engine client sees no change and leaves that daemon running.
  if (held !== undefined && ENGINE_POSTGRES_SETTINGS.every((name) => held[name] === wanted[name]))
    return undefined;
  const daemon = pid === undefined ? "an engine daemon" : `an engine daemon (pid ${pid})`;
  return `stackra dev --postgres: ${daemon} is already running without this Postgres, and this run would restart it for every app on this machine; stop the running \`stackra dev\` sessions and that daemon, or run \`stackra dev\` without --postgres`;
}
