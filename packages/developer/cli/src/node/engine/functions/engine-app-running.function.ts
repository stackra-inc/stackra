/**
 * Stackra file contract:
 * Purpose: `engineAppRunning(cwd, deps?)`, whether this member's own `stackra dev` is running its service right now:
 *          its live session record (`liveDevSession`: an alive `stackra dev` process of this member folder) names a
 *          gateway port that is not one of the daemon's own (`ENGINE_DAEMON_PORTS`), and that port is held by the
 *          engine daemon itself or by a process the daemon started. The engine daemon outlives `stackra dev` and serves
 *          every repository's apps, so neither the daemon, nor a stale dev facts file, nor another repository's app on
 *          the same port proves this member's session (review M1, re-review N1).
 * Boundary: reads one file and runs `lsof` and `ps` read-only from their absolute places; starts and stops nothing.
 *           Only when this answers true does `engineDatabaseUrl` ask the engine for an address, so `stackra db` never
 *           gets an address, and never makes the engine start a database, while this member's app is not running.
 * Runtime: node
 * Governing contract: STA-3299 (review M1, re-review N1: refuse without this member's live dev session).
 */
import { liveDevSession } from "#node/dev-session/functions/live-dev-session.function";
import { ENGINE_DAEMON_PORT } from "#node/engine/constants/engine-daemon-port.constant";
import { ENGINE_DAEMON_PORTS } from "#node/engine/constants/engine-daemon-ports.constant";
import { listeningPid } from "#node/engine/functions/listening-pid.function";
import { parentPid } from "#node/engine/functions/parent-pid.function";
import type { EngineAppRunningDeps } from "#node/engine/types/engine-app-running-deps.type";

/**
 * Whether this member's dev session is running its app.
 *
 * @param cwd - the member root.
 * @param deps - the machine's inputs; each defaults to the real one.
 * @returns true only for a live session of this member whose gateway port the daemon (or its child) holds.
 * @example
 * engineAppRunning("/repo/services/shop"); // true while `stackra dev` runs that service
 */
export function engineAppRunning(cwd: string, deps: EngineAppRunningDeps = {}): boolean {
  const session = (deps.session ?? liveDevSession)(cwd);
  // No record, a dead or foreign process, or another member's: no session of this member.
  if (session === undefined) return false;
  const port = session.gatewayPort;
  // The daemon holds its own ports with or without an app, so they prove nothing.
  if (ENGINE_DAEMON_PORTS.has(port)) return false;
  const listener = deps.listener ?? listeningPid;
  const daemon = listener(ENGINE_DAEMON_PORT);
  const app = listener(port);
  if (daemon === undefined || app === undefined) return false;
  // The daemon serves the run's gateway itself, or the app process it started does.
  return app === daemon || (deps.parent ?? parentPid)(app) === daemon;
}
