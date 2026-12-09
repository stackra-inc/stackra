/**
 * Stackra file contract:
 * Purpose: `psqlConnector(adminUrl, runner?)`, the default `SqlConnector` of the Figentra Data provisioner drivers (ADR
 *          0544 decision 8): each session runs `psql` (present on every Pigsty node and the admin node) against one
 *          database of the cluster as the admin role. A query is wrapped in `json_agg` and read back as JSON; statements
 *          run in order, each in its own transaction, and the first error stops the run (`ON_ERROR_STOP`).
 * Boundary: the admin URL is read by the caller from the job by NAME and handed here in memory. It never becomes an
 *           argument (a process list shows arguments): its parts reach psql as `PG*` variables of the child only, and
 *           SQL goes in on standard input. Errors are terse (`VERBOSITY=terse`) and cut to psql's own `ERROR:` lines,
 *           so a failed statement's text, which may hold a SCRAM verifier, is never quoted back; the URL never is.
 *           `.psqlrc` is skipped (`-X`). TLS verifies the server (STA-3977 F8): `PGSSLMODE` is `verify-full`
 *           (a URL's `require` or `verify-ca` is raised to it), and `PGSSLROOTCERT` is the URL's `sslrootcert` or
 *           Pigsty's cluster CA, `/etc/pki/ca.crt`, present on every Pigsty node and the admin node. A URL that turns
 *           the check off (`disable`, `allow`, `prefer`) is refused, naming the mode, never the URL.
 * Runtime: node
 * Governing contract: ADR 0544 (decisions 7, 8, 9; proposed, STA-3616); ADR 0173 (no secret is an argument);
 *                     STA-3977 (F8: verified TLS).
 */
import { RunwayInvalidError } from "#core/errors/runway-invalid.error";
import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import { runProgram } from "#node/functions/run-program.function";
import type { CommandRunner } from "#node/types/command-runner.type";
import type { SqlSession } from "#node/types/sql-session.type";
import type { SqlConnector } from "#node/types/sql-connector.type";

/** Pigsty's cluster CA on its nodes and the admin node, which signed every server certificate of the cluster. */
const PIGSTY_CA = "/etc/pki/ca.crt";

/** libpq modes that may skip the server check: refused. */
const UNVERIFIED = new Set(["disable", "allow", "prefer"]);

/** psql's flags: no .psqlrc, quiet, unaligned tuples only, stop on the first error, terse errors. */
const FLAGS = ["-X", "-q", "-A", "-t", "-v", "ON_ERROR_STOP=1", "-v", "VERBOSITY=terse"] as const;

/** The `PG*` variables of `adminUrl`, without the database. */
function connectionEnv(adminUrl: string): Record<string, string> {
  let url: URL;
  try {
    url = new URL(adminUrl);
  } catch {
    // URL errors quote their input, which holds the password: name the problem only.
    throw new RunwayInvalidError("admin url", [
      { path: "", message: "is not a postgresql:// URL" },
    ]);
  }
  if (url.protocol !== "postgresql:" && url.protocol !== "postgres:")
    throw new RunwayInvalidError("admin url", [
      { path: "", message: "is not a postgresql:// URL" },
    ]);
  const sslmode = url.searchParams.get("sslmode");
  if (sslmode !== null && UNVERIFIED.has(sslmode))
    throw new RunwayInvalidError("admin url", [
      {
        path: "sslmode",
        message: `is ${sslmode}, which does not verify the server: use verify-full`,
      },
    ]);
  return {
    PGHOST: url.hostname,
    PGPORT: url.port === "" ? "5432" : url.port,
    PGUSER: decodeURIComponent(url.username),
    PGPASSWORD: decodeURIComponent(url.password),
    // verify-full whatever weaker verifying mode the URL names: libpq's `require` checks nothing
    PGSSLMODE: "verify-full",
    PGSSLROOTCERT: url.searchParams.get("sslrootcert") ?? PIGSTY_CA,
    PGAPPNAME: "runway-data",
    PGCONNECT_TIMEOUT: "10",
  };
}

/** psql's `ERROR:`/`FATAL:` lines of a failure, without any statement text. */
function errorLines(error: unknown): string {
  const stderr = (error as { cause?: { stderr?: unknown } } | undefined)?.cause?.stderr;
  const text = typeof stderr === "string" ? stderr : "";
  const lines = text
    .split("\n")
    .map((line) => line.replace(/^psql:[^:]*:\d+:\s*/, "").trim())
    .filter((line) => /^(ERROR|FATAL|psql: error):/.test(line))
    .map((line) => line.replaceAll(/'[^']*'/g, "'…'"));
  return lines.length === 0 ? "psql failed" : lines.join("; ");
}

/**
 * A connector that opens psql sessions as the admin role of `adminUrl`.
 *
 * @param adminUrl - the admin URL, read by the caller from the job variable the cluster file names.
 * @param runner - the command runner; a test passes a fake.
 * @example
 * const connect = psqlConnector(secretOf(process.env, cluster.admin.secrets.adminUrl));
 * const session = await connect("postgres");
 * await session.query("SELECT datname FROM pg_database");
 */
export function psqlConnector(adminUrl: string, runner: CommandRunner = runProgram): SqlConnector {
  const base = connectionEnv(adminUrl);
  return async (database: string): Promise<SqlSession> => {
    const env = { ...base, PGDATABASE: database };
    const call = async (input: string, what: string): Promise<string> => {
      try {
        return await runner("psql", FLAGS, { input, env });
      } catch (error) {
        throw new RunwayUnresolvedError(`psql on ${database} (${what}): ${errorLines(error)}`);
      }
    };
    return {
      async query(sql: string): Promise<Record<string, unknown>[]> {
        const out = await call(
          `SELECT coalesce(json_agg(q), '[]'::json) FROM (${sql}) q;\n`,
          "query",
        );
        const text = out.trim();
        if (text === "") return [];
        const rows: unknown = JSON.parse(text);
        return Array.isArray(rows) ? (rows as Record<string, unknown>[]) : [];
      },
      async run(statements: readonly string[]): Promise<void> {
        if (statements.length === 0) return;
        await call(
          `${statements.map((statement) => `${statement};`).join("\n")}\n`,
          `${statements.length} statement(s)`,
        );
      },
    };
  };
}
