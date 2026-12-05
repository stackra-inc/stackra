/**
 * Stackra file contract:
 * Purpose: `engineAppRunning(cwd, deps?)`, whether a `stackra dev` session of this repository is running its service
 *          right now: the dev facts `stackra dev` wrote exist, and the gateway port they name (the engine's default
 *          4000 when they name none) is held by the engine daemon itself, or by a process the daemon started. The
 *          engine daemon outlives `stackra dev`, and its database cluster may outlive it too, so neither proves a
 *          session; the gateway listener does, since it is open only while an app runs.
 * Boundary: reads one file and runs `lsof` and `ps` read-only (`listeningPid`, `parentPid`); starts and stops nothing.
 *           Only when this answers true does `engineDatabaseUrl` ask the engine for an address, so `stackra db` never
 *           gets an address, and never makes the engine start a database, while no app runs: a running app means the
 *           engine already started its database. A port held by another program (not the daemon, nor a child of it)
 *           does not count.
 * Runtime: node
 * Governing contract: STA-3299 (review M1: refuse without a live dev session); ADR 0296 (decision 1: the dev facts).
 */
import { ENGINE_DAEMON_PORT } from "#node/engine/constants/engine-daemon-port.constant";
import { listeningPid } from "#node/engine/functions/listening-pid.function";
import { parentPid } from "#node/engine/functions/parent-pid.function";
import type { EngineAppRunningDeps } from "#node/engine/types/engine-app-running-deps.type";
import { devFactsOf } from "#node/functions/dev-facts-of.function";

/** The gateway port `encore run` serves on when the root runway names none. */
const DEFAULT_GATEWAY_PORT = 4000;

/**
 * Whether a dev session of the repository around `cwd` is running its app.
 *
 * @param cwd - the member root.
 * @param deps - the machine's inputs; each defaults to the real one.
 * @returns true only when the facts exist and the daemon (or its child) holds their gateway port.
 * @example
 * engineAppRunning("/repo/services/shop"); // true while `stackra dev` runs the service
 */
export function engineAppRunning(cwd: string, deps: EngineAppRunningDeps = {}): boolean {
  const facts = (deps.facts ?? devFactsOf)(cwd);
  // No facts file: `stackra dev` never ran in this repository.
  if (facts === undefined) return false;
  const named = facts.infra?.["gateway"]?.port;
  const port = typeof named === "number" && Number.isInteger(named) ? named : DEFAULT_GATEWAY_PORT;
  const listener = deps.listener ?? listeningPid;
  const daemon = listener(ENGINE_DAEMON_PORT);
  const app = listener(port);
  if (daemon === undefined || app === undefined) return false;
  // The daemon serves the run's gateway itself, or the app process it started does.
  return app === daemon || (deps.parent ?? parentPid)(app) === daemon;
}
