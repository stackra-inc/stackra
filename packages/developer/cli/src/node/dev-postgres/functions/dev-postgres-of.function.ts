/**
 * Stackra file contract:
 * Purpose: `devPostgresOf(values, env?)`, the dev Postgres a `stackra dev` run uses instead of the engine's Docker
 *          container: the `--postgres <url>` flag of this run, else `STACKRA_DEV_POSTGRES_URL` (a root run hands it
 *          to its member runs through turbo; a developer may set it), checked by `parseDevPostgresUrl`; undefined when
 *          neither is given, which is the default Docker mode.
 * Boundary: pure; throws `CliUsageError` for a flag without a URL or an address `parseDevPostgresUrl` refuses, with the
 *           password redacted. An empty variable counts as not set.
 * Runtime: node
 * Governing contract: STA-3294 (question 10: one opt-in mode, no automatic fallback).
 */
import { DEV_POSTGRES_VARIABLE } from "#node/dev-postgres/constants/dev-postgres-variable.constant";
import { parseDevPostgresUrl } from "#node/dev-postgres/functions/parse-dev-postgres-url.function";
import type { DevPostgres } from "#node/dev-postgres/types/dev-postgres.type";
import { CliUsageError } from "#node/errors/cli-usage.error";

/**
 * The dev Postgres of this run.
 *
 * @param values - the run's parsed options (`--postgres` when given).
 * @param env - the run's environment (`process.env` by default).
 * @returns the checked address, or undefined in the default Docker mode.
 * @throws CliUsageError when the flag has no URL or the address is refused.
 * @example
 * devPostgresOf({ postgres: "postgresql://postgres@127.0.0.1:5432/postgres" })?.server;
 * // "postgresql://127.0.0.1:5432/postgres"
 */
export function devPostgresOf(
  values: Readonly<Record<string, string | boolean | undefined>>,
  env: Readonly<Record<string, string | undefined>> = process.env,
): DevPostgres | undefined {
  const flag = values["postgres"];
  if (flag !== undefined) {
    if (typeof flag !== "string" || flag === "")
      throw new CliUsageError(
        "--postgres needs a URL: postgresql://<user>:<password>@<host>:<port>/<database>",
      );
    return parseDevPostgresUrl(flag, "--postgres");
  }
  const variable = env[DEV_POSTGRES_VARIABLE];
  if (variable === undefined || variable === "") return undefined;
  return parseDevPostgresUrl(variable, DEV_POSTGRES_VARIABLE);
}
