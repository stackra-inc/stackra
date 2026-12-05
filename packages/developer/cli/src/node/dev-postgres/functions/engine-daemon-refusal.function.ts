/**
 * Stackra file contract:
 * Purpose: `engineDaemonRefusal(postgres, deps?)`, the one line a `stackra dev` run stops with because starting the
 *          engine would restart the running engine daemon for every app on the machine, or undefined when it may go
 *          on. The daemon reads its external Postgres settings only when it starts, there is one daemon per machine,
 *          and an engine client whose settings differ restarts it (STA-3294, risk R2). `stackra dev` asks twice: before
 *          anything starts, and again immediately before the engine process starts (review H1), since gen and the
 *          engine delivery between them can take a while.
 *          - The `--postgres` mode (`postgres` given): no socket file goes on (the client starts a daemon with this
 *            run's settings). A socket that answers, refuses or cannot be told is probed again a few times, a short
 *            wait apart, until its holder is found (`socketHolder`: `/proc` or `lsof`); a holder with exactly this
 *            run's four settings goes on (an earlier `--postgres` run's, or a sibling member's started a moment ago,
 *            review M5); any other holder, or one whose settings cannot be read, refuses, naming its pid. A socket that
 *            still refuses refuses too: a daemon may be restarting, and starting now could race it (review H1).
 *          - The default mode (`postgres` undefined): refuses only on proof, a daemon whose settings hold a
 *            `--postgres` server, which this run would restart on the Docker driver (review M1); anything less goes on
 *            as before. A peer that runs the engine itself, not through `stackra dev`, is not covered.
 * Boundary: read-only: socket connections, `/proc` or `lsof`, `ps`; it never stops, restarts or starts a daemon. A
 *           line names the daemon's pid and the socket path at most, never a setting value read from the daemon (not
 *           even its host, review N2), and never tells the reader to stop a daemon that serves every app on the
 *           machine (review L6).
 * Runtime: node
 * Governing contract: STA-3294 (question 10, risk R2: refuse rather than restart the machine's shared daemon; review
 *                     H1, M1, M5, L6).
 */
import { ENGINE_POSTGRES_SETTINGS } from "#node/dev-postgres/constants/engine-postgres-settings.constant";
import { devPostgresEngineEnv } from "#node/dev-postgres/functions/dev-postgres-engine-env.function";
import type { DevPostgres } from "#node/dev-postgres/types/dev-postgres.type";
import type { EngineDaemonRefusalDeps } from "#node/dev-postgres/types/engine-daemon-refusal-deps.type";
import { engineDaemonSettings } from "#node/engine/functions/engine-daemon-settings.function";
import { engineDaemonSocket } from "#node/engine/functions/engine-daemon-socket.function";
import { socketAnswers } from "#node/engine/functions/socket-answers.function";
import { socketHolder } from "#node/engine/functions/socket-holder.function";
import type { SocketAnswer } from "#node/engine/types/socket-answer.type";

/** How many times a socket that is not plainly absent is probed before the run refuses. */
const ATTEMPTS = 5;

/** The wait between two probes, in milliseconds. */
const PAUSE_MS = 400;

/** The way out every `--postgres` refusal ends with: the daemon serves every app, so it is never to be stopped. */
const WAY_OUT =
  "it serves every app on this machine, so leave it running: run `stackra dev` without --postgres, or use --postgres where the engine has its own HOME and no other daemon (a sandbox, another user)";

/**
 * Waits `ms` milliseconds.
 *
 * @param ms - the wait.
 * @returns a promise that settles after it.
 */
function pause(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * Why this run must not start the engine, or undefined when it may.
 *
 * @param postgres - the run's checked dev Postgres, or undefined in the default (Docker) mode.
 * @param deps - the machine's inputs; each defaults to the real one.
 * @returns the refusal line, or undefined.
 * @example
 * await engineDaemonRefusal(postgres);
 * // "stackra dev --postgres: an engine daemon (pid 85780) is already running without this Postgres, …"
 */
export async function engineDaemonRefusal(
  postgres: DevPostgres | undefined,
  deps: EngineDaemonRefusalDeps = {},
): Promise<string | undefined> {
  const socket = (deps.socket ?? engineDaemonSocket)();
  // No home or cache folder: the engine cannot place a socket either, so no daemon can be reached to restart.
  if (socket === undefined) return undefined;
  const answers = deps.answers ?? socketAnswers;
  const holder = deps.holder ?? socketHolder;
  const settings = deps.settings ?? engineDaemonSettings;

  if (postgres === undefined) {
    // The default mode refuses only on proof: a daemon holding a `--postgres` server would be restarted on Docker.
    if ((await answers(socket)) === "no") return undefined;
    const pid = holder(socket);
    const server = pid === undefined ? undefined : settings(pid)?.["ENCORE_SQLDB_HOST"];
    if (pid === undefined || server === undefined || server === "") return undefined;
    // No setting value is printed, the host included: a value read from another process is compared, never shown.
    return `stackra dev: the engine daemon (pid ${pid}) runs with an external Postgres, and this run without it would restart it on the Docker driver for every app on this machine; it serves every app here, so leave it running: give this run the same STACKRA_DEV_POSTGRES_URL`;
  }

  const wanted = devPostgresEngineEnv(postgres);
  let last: SocketAnswer = "unknown";
  for (let attempt = 1; attempt <= (deps.attempts ?? ATTEMPTS); attempt += 1) {
    last = await answers(socket);
    if (last === "no") return undefined;
    const pid = holder(socket);
    if (pid !== undefined) {
      const held = settings(pid);
      // Exactly this run's settings: the engine client sees no change and leaves that daemon running.
      if (
        held !== undefined &&
        ENGINE_POSTGRES_SETTINGS.every((name) => held[name] === wanted[name])
      )
        return undefined;
      return `stackra dev --postgres: an engine daemon (pid ${pid}) is already running without this Postgres, and this run would restart it; ${WAY_OUT}`;
    }
    // No holder yet: a daemon starting (a sibling member's) or being replaced; look again shortly.
    if (attempt < (deps.attempts ?? ATTEMPTS)) await (deps.wait ?? pause)(PAUSE_MS);
  }
  if (last === "refused")
    return `stackra dev --postgres: the engine daemon socket ${socket} is there but nothing answers on it, so a daemon may be restarting; try again in a moment (if no engine daemon runs for this user, that socket file is stale)`;
  return `stackra dev --postgres: an engine daemon answers on ${socket}, but which process it is cannot be told, and this run could restart it; ${WAY_OUT}`;
}
