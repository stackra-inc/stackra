/**
 * Stackra file contract:
 * Purpose: `startDevDatabase(options)`, the Postgres of a local Workers dev run: the developer's own when a variable of
 *          `DEV_WORKER_DEFAULTS.databaseVariables` (`DATABASE_URL`) holds one (a local Postgres, the sandbox's), else
 *          PGlite served over the Postgres wire protocol by `pglite-server` (`@electric-sql/pglite-socket`) on a free
 *          local port, with its data under `.stackra/dev/pglite/<member>` (kept between runs), the approved contrib
 *          extensions loaded and pgvector when the member installs PGlite's bundle of it. No Docker either way.
 * Boundary: starts at most one child process, bound to 127.0.0.1, and stops it with `stop()`. Never prints the URL or
 *           the environment. Refuses with a `CliUsageError` naming both fixes (set `DATABASE_URL`, or add the PGlite
 *           packages) when `pglite-server` is not installed, and with an `Error` carrying its last output when it exits
 *           or does not accept a connection in time. PGlite is one Postgres process with a multiplexer: enough for dev,
 *           and the documented fix for anything it cannot do is a local Postgres through `DATABASE_URL`.
 * Runtime: node
 * Governing contract: ADR 0542 (decision 3: the Worker reaches Postgres through Hyperdrive, here pointed at this URL);
 *                     ADR 0160 (approved extensions); STA-3294 (Q10).
 */
import type { ChildProcess } from "node:child_process";
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { connect, createServer } from "node:net";
import { join } from "node:path";

import crossSpawn from "cross-spawn";

import { DEV_WORKER_DEFAULTS } from "#node/dev-worker/constants/dev-worker-defaults.constant";
import type { DevDatabase } from "#node/dev-worker/types/dev-database.type";
import { CliUsageError } from "#node/errors/cli-usage.error";
import { toolEnv } from "#node/functions/tool-env.function";

/** How often the readiness probe tries to connect. */
const PROBE_EVERY_MS = 200;

/** The output kept from PGlite for a failure message. */
const KEEP_OUTPUT = 4000;

/** A free TCP port on `host`, picked by the system. */
function freePort(host: string): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.once("error", reject);
    server.listen(0, host, () => {
      const address = server.address();
      const port = typeof address === "object" && address !== null ? address.port : 0;
      server.close(() => resolve(port));
    });
  });
}

/** Whether something accepts a TCP connection at `host:port`. */
function accepts(host: string, port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = connect({ host, port });
    socket.once("connect", () => {
      socket.end();
      resolve(true);
    });
    socket.once("error", () => resolve(false));
  });
}

/** Whether `name` resolves from the member, so an optional PGlite bundle is loaded only when installed. */
function installed(memberRoot: string, name: string): boolean {
  try {
    createRequire(join(memberRoot, "package.json")).resolve(`${name}/package.json`);
    return true;
  } catch {
    return false;
  }
}

/** Waits until `child` accepts connections at `host:port`, or fails with its output. */
async function ready(
  child: ChildProcess,
  host: string,
  port: number,
  output: () => string,
): Promise<void> {
  let exited: number | null | undefined;
  child.once("exit", (code) => {
    exited = code;
  });
  // A child that never started (the program is missing) ends the wait at once; the caller reports why.
  child.once("error", () => {
    exited = null;
  });
  const deadline = Date.now() + DEV_WORKER_DEFAULTS.pglite.readyTimeoutMs;
  while (Date.now() < deadline) {
    if (exited !== undefined)
      throw new Error(`PGlite stopped before it served (exit ${String(exited)}):\n${output()}`);
    if (await accepts(host, port)) return;
    await new Promise((resolve) => {
      setTimeout(resolve, PROBE_EVERY_MS);
    });
  }
  child.kill("SIGTERM");
  throw new Error(
    `PGlite did not accept a connection within ${DEV_WORKER_DEFAULTS.pglite.readyTimeoutMs} ms:\n${output()}`,
  );
}

/**
 * The database of a local Workers dev run, started when needed.
 *
 * @param options - the workspace `root`, the service's `memberRoot` and `member` key (its PGlite folder), and the
 *                  developer's environment `env` (its dev secrets included).
 * @throws CliUsageError when no URL is set and `pglite-server` is not installed.
 * @throws Error when PGlite exits or does not accept a connection in time.
 * @example
 * const database = await startDevDatabase({ root, memberRoot, member: "example", env: process.env });
 * // … database.url reaches wrangler dev and the migrator …
 * await database.stop();
 */
export async function startDevDatabase(options: {
  readonly root: string;
  readonly memberRoot: string;
  readonly member: string;
  readonly env: Readonly<Record<string, string | undefined>>;
}): Promise<DevDatabase> {
  const given = DEV_WORKER_DEFAULTS.databaseVariables
    .map((name) => options.env[name])
    .find((value): value is string => value !== undefined && value !== "");
  if (given !== undefined) return { url: given, source: "url", stop: async () => {} };

  const { pglite, host } = DEV_WORKER_DEFAULTS;
  const dataDir = join(options.root, pglite.dataDir, options.member);
  mkdirSync(dataDir, { recursive: true });
  const port = await freePort(host);
  const extensions = [
    ...pglite.extensions,
    ...(installed(options.memberRoot, pglite.vector.package)
      ? [`${pglite.vector.package}:${pglite.vector.extension}`]
      : []),
  ];
  let kept = "";
  const keep = (chunk: Buffer): void => {
    kept = (kept + chunk.toString("utf8")).slice(-KEEP_OUTPUT);
  };
  const child = crossSpawn(
    pglite.command,
    [
      `--db=${dataDir}`,
      `--host=${host}`,
      `--port=${port}`,
      `--max-connections=${pglite.maxConnections}`,
      `--extensions=${extensions.join(",")}`,
    ],
    {
      cwd: options.memberRoot,
      // The developer's environment, with the member's own bins first, so its pinned PGlite wins.
      env: toolEnv(options.memberRoot, {}, { ...options.env }),
      stdio: ["ignore", "pipe", "pipe"],
    },
  );
  child.stdout?.on("data", keep);
  child.stderr?.on("data", keep);
  const missing = new Promise<never>((_, reject) => {
    child.once("error", (error: NodeJS.ErrnoException) => {
      reject(
        error.code === "ENOENT"
          ? new CliUsageError(
              `no Postgres for the dev database: set DATABASE_URL to a local Postgres, or add ${pglite.packages.join(" and ")} as devDependencies of this service so dev runs PGlite`,
            )
          : error,
      );
    });
  });
  // The race reads the refusal; this handler keeps a later spawn error from being an unhandled rejection.
  missing.catch(() => undefined);
  await Promise.race([ready(child, host, port, () => kept), missing]);
  const url = `postgresql://${pglite.user}:${pglite.user}@${host}:${port}/${pglite.database}?sslmode=disable`;
  return {
    url,
    source: "pglite",
    stop: () =>
      new Promise<void>((resolve) => {
        if (child.exitCode !== null || child.signalCode !== null) {
          resolve();
          return;
        }
        child.once("exit", () => resolve());
        child.kill("SIGTERM");
      }),
  };
}
