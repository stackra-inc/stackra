/**
 * Stackra file contract:
 * Purpose: `devDatabaseAddress(environment, cwd, sources?)`, where a `stackra db` command (`migrate`, `rollback`,
 *          `seed`, and `seed-pack`, which asks once before its records) finds its database during `stackra dev`.
 *          Outside `dev` nothing changes: the runner reads the shell's `DATABASE_DIRECT_URL`, else `DATABASE_URL`, as
 *          before, and no line is printed. On `dev` the first of these wins: a set `DATABASE_DIRECT_URL` or
 *          `DATABASE_URL` (a set variable always wins), the loopback `postgres` entry of the dev facts file
 *          `stackra dev` wrote (`factsDatabaseUrl`), then, while this member's `stackra dev` runs in the `--postgres`
 *          mode, the member's database on that server from the `--postgres` URL (`devPostgresDatabaseUrl`, which
 *          answers a refusal line when the URL is not in the shell), else the running engine's address of the member's
 *          database (`engineDatabaseUrl`). It answers exactly one line naming the source it used, the address shown
 *          with its whole user part redacted, or, when none answers, one line saying to start `stackra dev` or set the
 *          variable.
 * Boundary: reads; starts nothing (the engine is asked only when its own daemon runs a `stackra dev` app). A found
 *           address goes to the runner as `DATABASE_URL` through `env`, never through output: every printed address
 *           passes `redactDatabaseUrl`. `DATABASE_URL` rather than `DATABASE_DIRECT_URL`: a local address has no pooling
 *           proxy in front, which is the case `DATABASE_URL` stands for (ADR 0473 decision 3).
 * Runtime: node
 * Governing contract: STA-3299 (accepted by the owner on 2026-12-04; review H1, M1, L1, L2); ADR 0473 (decision 3:
 *                     the direct URL); ADR 0296 (decision 1: the dev facts); STA-3294 (question 10: the `--postgres`
 *                     mode).
 */
import { devPostgresDatabaseUrl } from "#node/dev-postgres/functions/dev-postgres-database-url.function";
import { engineDatabaseUrl } from "#node/engine/functions/engine-database-url.function";
import { factsDatabaseUrl } from "#node/functions/facts-database-url.function";
import { redactDatabaseUrl } from "#node/functions/redact-database-url.function";
import type { DevDatabaseAddress } from "#node/types/dev-database-address.type";
import type { DevDatabaseSources } from "#node/types/dev-database-sources.type";

/** The variables a runner reads, in the order `directDatabaseUrl` reads them: the first set one wins. */
const VARIABLES = ["DATABASE_DIRECT_URL", "DATABASE_URL"] as const;

/** The line prefix every answer shares, so each reads as the `db` command's own and names the environment. */
const PREFIX = "db (dev):";

/**
 * The dev database address of a `stackra db` command.
 *
 * @param environment - the command's target environment (`databaseEnvironment`).
 * @param cwd - the member folder the command runs in.
 * @param sources - where to look; each defaults to the real source.
 * @returns the address and its one line, or the one line that says how to give one.
 * @example
 * devDatabaseAddress("dev", "/repo/services/shop");
 * // { found: true, line: "db (dev): database from the running engine: postgresql://***@127.0.0.1:9500/shop",
 * //   env: { DATABASE_URL: "postgresql://shop:…@127.0.0.1:9500/shop" } }
 */
export function devDatabaseAddress(
  environment: string,
  cwd: string,
  sources: DevDatabaseSources = {},
): DevDatabaseAddress {
  // Another environment keeps today's behaviour: its runway and config set the variables.
  if (environment !== "dev") return { found: true, line: undefined, env: {} };
  const env = sources.env ?? process.env;
  for (const name of VARIABLES) {
    const value = env[name];
    // The runner reads the variable itself, so nothing is handed on; the line only says which one it reads.
    if (value !== undefined && value !== "")
      return {
        found: true,
        line: `${PREFIX} database from ${name} in the shell: ${redactDatabaseUrl(value)}`,
        env: {},
      };
  }
  const fromFacts = (sources.facts ?? factsDatabaseUrl)(cwd);
  if (fromFacts !== undefined)
    return {
      found: true,
      line: `${PREFIX} database from the dev facts file (.stackra/dev/ports.json): ${redactDatabaseUrl(fromFacts)}`,
      env: { DATABASE_URL: fromFacts },
    };
  // A `--postgres` dev session: the database is on the server its URL names, not behind the engine's proxy.
  const fromPostgres = (sources.postgres ?? devPostgresDatabaseUrl)(cwd, { env });
  if (fromPostgres !== undefined)
    return "refusal" in fromPostgres
      ? { found: false, line: fromPostgres.refusal }
      : {
          found: true,
          line: `${PREFIX} database from stackra dev --postgres: ${redactDatabaseUrl(fromPostgres.url)}`,
          env: { DATABASE_URL: fromPostgres.url },
        };
  const fromEngine = (sources.engine ?? engineDatabaseUrl)(cwd);
  if (fromEngine !== undefined)
    return {
      found: true,
      line: `${PREFIX} database from the running engine: ${redactDatabaseUrl(fromEngine)}`,
      env: { DATABASE_URL: fromEngine },
    };
  return {
    found: false,
    line: `${PREFIX} no dev database is running: start \`stackra dev\`, or set DATABASE_URL`,
  };
}
