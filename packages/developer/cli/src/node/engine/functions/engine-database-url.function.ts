/**
 * Stackra file contract:
 * Purpose: `engineDatabaseUrl(cwd, deps?)`, the local address of a service's own database as the running engine gives
 *          it: the database name is read from the `database.ts` gen wrote under the member's generated service folder
 *          (`new SQLDatabase("<name>"`), then the engine's `db conn-uri <name> --admin` answers the address (admin,
 *          because the migration runner changes the schema). Undefined when the member has no generated database, the
 *          engine is not delivered, no engine daemon is running, the daemon is another engine's, no `stackra dev`
 *          session is running its app (`engineAppRunning`), or the engine gives no address.
 * Boundary: reads one generated file and runs one engine command, without a shell, with a 15 s limit, only when the
 *           delivered engine (`engineRun`, telemetry off) is the very binary holding the daemon port
 *           (`engineDaemonHolder`). An engine command reaches the daemon and, when the daemon is not running or is
 *           another engine's version, may start or restart it, and with no app running it may start the database
 *           cluster; so with no daemon, another engine's, or no running app, nothing runs and nothing is started or
 *           stopped. The address carries a password: it is returned, never printed here.
 * Runtime: node
 * Governing contract: STA-3299 (`stackra db` finds the dev database by itself); STA-3270 (one engine path, telemetry
 *                     off); amendment 2026-12-04 loop 1, step 5 (the binary holding the daemon decides); review M1.
 */
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, realpathSync } from "node:fs";
import { join } from "node:path";

import { ENCORE_SERVICES_DIR } from "@stackra/gen";

import { engineAppRunning } from "#node/engine/functions/engine-app-running.function";
import { engineDaemonHolder } from "#node/engine/functions/engine-daemon-holder.function";
import { engineRun } from "#node/engine/functions/engine-run.function";
import type { EngineAnswer } from "#node/engine/types/engine-answer.type";
import type { EngineDatabaseDeps } from "#node/engine/types/engine-database-deps.type";
import type { ToolRun } from "#node/types/tool-run.type";

/** How long the engine may take to answer the address before it is stopped. */
const ANSWER_MS = 15_000;

/** The database declaration gen writes: `new SQLDatabase("<name>", {`, the name as a JSON string. */
const DECLARATION = /new SQLDatabase\(("(?:[^"\\]|\\.)*")/;

/** A Postgres connection string, which is all the engine's answer may be. */
const POSTGRES_URL = /^postgres(?:ql)?:\/\/\S+$/;

/**
 * The name of the member's own database, from the generated declaration.
 *
 * @param cwd - the member root, which holds the generated service folder.
 * @returns the database name, or undefined when gen wrote no database (or has not run).
 */
function databaseNameOf(cwd: string): string | undefined {
  const services = join(cwd, ENCORE_SERVICES_DIR);
  if (!existsSync(services)) return undefined;
  // One member is one service, so the first folder (in name order) with a declaration is the member's database.
  for (const folder of readdirSync(services).toSorted()) {
    const file = join(services, folder, "database.ts");
    if (!existsSync(file)) continue;
    const literal = DECLARATION.exec(readFileSync(file, "utf8"))?.[1];
    if (literal === undefined) continue;
    const name = JSON.parse(literal) as unknown;
    if (typeof name === "string" && name !== "") return name;
  }
  return undefined;
}

/**
 * Whether two paths name the same file once links are resolved (a Homebrew link and its target count once).
 *
 * @param a - the first path.
 * @param b - the second path.
 * @returns true when both resolve to one file.
 */
function sameFile(a: string, b: string): boolean {
  try {
    return realpathSync(a) === realpathSync(b);
  } catch {
    // A path that does not resolve can only be compared as written.
    return a === b;
  }
}

/**
 * Runs the engine process and captures its answer.
 *
 * @param tool - the engine process.
 * @returns its exit status and standard output.
 */
function runEngine(tool: ToolRun): EngineAnswer {
  const result = spawnSync(tool.command, [...tool.args], {
    cwd: tool.cwd,
    env: { ...process.env, ...tool.env },
    encoding: "utf8",
    timeout: ANSWER_MS,
    // Its standard error (a "not running" notice) is not the CLI's output; the caller prints one line of its own.
    stdio: ["ignore", "pipe", "ignore"],
  });
  return { status: result.status, stdout: typeof result.stdout === "string" ? result.stdout : "" };
}

/**
 * The address of the member's database from the running engine.
 *
 * @param cwd - the member root.
 * @param deps - the machine's inputs; each defaults to the real one.
 * @returns the address (with its password), or undefined when the engine cannot give one.
 * @example
 * engineDatabaseUrl("/repo/services/shop"); // "postgresql://shop:…@127.0.0.1:9500/shop?sslmode=disable"
 */
export function engineDatabaseUrl(cwd: string, deps: EngineDatabaseDeps = {}): string | undefined {
  // The cheap checks first: no generated database means no engine is consulted at all.
  const name = databaseNameOf(cwd);
  if (name === undefined) return undefined;
  let tool: ToolRun;
  try {
    tool = (deps.engine ?? engineRun)(["db", "conn-uri", name, "--admin"], cwd);
  } catch {
    // The engine is not delivered (`stackra dev` delivers it), so no dev session of this project is running.
    return undefined;
  }
  // Only the delivered engine's own daemon is asked: another engine's would be restarted by this one's command.
  const holder = (deps.holder ?? engineDaemonHolder)();
  if (holder === undefined || !sameFile(holder, tool.command)) return undefined;
  // A resident daemon is not a dev session: only a running app (whose database is already up) is asked.
  if (!(deps.session ?? engineAppRunning)(cwd)) return undefined;
  const answer = (deps.run ?? runEngine)(tool);
  if (answer.status !== 0) return undefined;
  const url = answer.stdout.trim();
  return POSTGRES_URL.test(url) ? url : undefined;
}
