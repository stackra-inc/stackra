/**
 * Stackra file contract:
 * Purpose: `inspectionSetup(io, member)`, where a `stackra db:schema`, `db:query` or `db:migrations:status` run reads:
 *          the member's folder (`--member`, relative to the run's folder) and the environment its inspection connects
 *          with. That is the process environment as it is when it names `DATABASE_DIRECT_URL` or `DATABASE_URL`, or
 *          when `STACKRA_ENVIRONMENT` names anything but `dev`; otherwise (local dev, nothing set) `DATABASE_URL` is
 *          the local database's, from the engine's `db conn-uri <database>` in the member's folder, the database being
 *          the one gen declared in the generated services folder (`<services>/<member>/database.ts`).
 * Boundary: never prints or returns the connection string to the caller's output; it only travels in the environment
 *           handed to the member's inspection, which checks the environment and the host itself (`inspectionTarget`).
 *           Runs only the engine's `db conn-uri`, without a shell, and always the delivered, pinned engine with
 *           telemetry off (`engineRun`), never a program on PATH (STA-3270). A refusal names neither the engine nor
 *           the generated folder, whose names are the runtime vendor's (owner ruling of 2026-12-04).
 * Runtime: node
 * Governing contract: ADR 0282 (decision 5: query the local database); ADR 0238 (one logical database per service);
 *                     STA-2906; STA-3270 (one engine path).
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";

import type { CommandIo } from "@stackra/console";
import { ENCORE_SERVICES_DIR } from "@stackra/gen";

import { engineRun } from "#node/engine/functions/engine-run.function";
import { CliUsageError } from "#node/errors/cli-usage.error";

/** The generated database declaration: `new SQLDatabase("<name>", …)`. */
const SQL_DATABASE = /new SQLDatabase\(\s*"([^"]+)"/;

/** A Postgres connection string on a line of its own. */
const CONNECTION_STRING = /^postgres(?:ql)?:\/\/\S+$/;

/**
 * The member folder and the environment of an inspection.
 *
 * @param io - the run's io; its process runs the engine's `db conn-uri`.
 * @param member - the member's folder, relative to `io.cwd`.
 * @param env - the process environment, `process.env` by default; it also names `STACKRA_ENGINE_BINARY` and
 *              `STACKRA_ENGINE_CACHE` for `engineRun`.
 * @throws CliUsageError when the folder is not a member, or in local dev with no URL set the member has no generated
 *         database or no local one is running.
 * @throws EngineUnavailableError in local dev with no URL set when the pinned engine is not delivered yet.
 * @example
 * const { cwd, env } = await inspectionSetup(io, "services/notes");
 */
export async function inspectionSetup(
  io: CommandIo,
  member: string,
  env: Readonly<Record<string, string | undefined>> = process.env,
): Promise<{ readonly cwd: string; readonly env: Readonly<Record<string, string | undefined>> }> {
  const cwd = resolve(io.cwd, member);
  if (!existsSync(join(cwd, "package.json")))
    throw new CliUsageError(
      `${member} is not a member folder (no package.json)`,
      "Pass --member with the service's folder, such as services/notes",
    );
  if (env["DATABASE_DIRECT_URL"] || env["DATABASE_URL"]) return { cwd, env };
  if ((env["STACKRA_ENVIRONMENT"] || "dev") !== "dev") return { cwd, env };
  const database = generatedDatabase(cwd);
  if (database === undefined)
    throw new CliUsageError(
      `${member} declares no database yet`,
      "Run `stackra gen` in a service with models, or set DATABASE_URL",
    );
  // The delivered, pinned engine (or the STACKRA_ENGINE_BINARY override), never one on PATH; an empty engine cache
  // is refused by engineRun with `stackra engine fetch`, the command that fills it.
  const engine = engineRun(["db", "conn-uri", database], cwd, { env });
  // ToolRun.env is optional and ConsoleRunOptions is exact (exactOptionalPropertyTypes): pass env only when set.
  const { code, output } = await io.process.run(engine.command, engine.args, {
    cwd,
    ...(engine.env === undefined ? {} : { env: engine.env }),
    check: false,
  });
  const url = output
    .split("\n")
    .map((line) => line.trim())
    .find((line) => CONNECTION_STRING.test(line));
  if (code !== 0 || url === undefined)
    throw new CliUsageError(
      `no local ${database} database is running to read`,
      "Start the app with `stackra dev`, or set DATABASE_URL",
    );
  return { cwd, env: { ...env, DATABASE_URL: url } };
}

/** The database name gen declared for the member at `cwd` in the generated services folder, or undefined. */
function generatedDatabase(cwd: string): string | undefined {
  const root = join(cwd, ENCORE_SERVICES_DIR);
  if (!existsSync(root)) return undefined;
  for (const entry of readdirSync(root, { withFileTypes: true })) {
    const file = join(root, entry.name, "database.ts");
    if (!entry.isDirectory() || !existsSync(file)) continue;
    const name = SQL_DATABASE.exec(readFileSync(file, "utf8"))?.[1];
    if (name !== undefined) return name;
  }
  return undefined;
}
