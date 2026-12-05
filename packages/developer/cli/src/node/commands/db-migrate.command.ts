/**
 * Stackra file contract:
 * Purpose: `DbMigrateCommand`, `stackra db migrate [--env <environment>]`: applies the member's pending migrations in
 *          order and lists them (`--json`: the environment and the applied names). It is the release step, in every
 *          environment, SaaS and on-prem.
 * Boundary: runs in the member's folder through its own `@stackra/database/node`; the CLI holds no database driver.
 *           The connection comes from the member's runway and config, never from an argument. On `dev` without
 *           `DATABASE_DIRECT_URL` or `DATABASE_URL` it is the dev database `stackra dev` runs (`devDatabaseAddress`:
 *           the dev facts file, else the running engine), named in one line with its password redacted; with none
 *           running the command fails with one line before the runner loads (STA-3299).
 * Runtime: node
 * Governing contract: ADR 0159 (decision 2 as amended 2026-10-24: `stackra db migrate` is a release step); ADR 0282
 *                     (decision 3); ADR 0352 (amended 2026-11-07: infra is figentra/infra's Pulumi stacks, never a CLI command); ADR 0506;
 *                     STA-1966; STA-3299.
 */
import { Command, CommandError, Option, type CommandIo } from "@stackra/console";
import { Str } from "@stackra/validation";

import { databaseEnvironment } from "#node/functions/database-environment.function";
import { devDatabaseAddress } from "#node/functions/dev-database-address.function";
import { loadDatabaseRunner } from "#node/functions/load-database-runner.function";
import { withProcessEnv } from "#node/functions/with-process-env.function";

/** Applies the member's pending migrations. */
export class DbMigrateCommand extends Command({
  name: "db:migrate",
  description: "Apply the member's pending migrations in order (the release step)",
  bin: true,
}) {
  /** The target environment. */
  @Option({
    description:
      "dev, preview, test, staging or production (default: STACKRA_ENVIRONMENT, else dev)",
  })
  @Str
  env?: string;

  /** Applies the migrations and returns what it applied. */
  async handle(io: CommandIo): Promise<Readonly<Record<string, unknown>>> {
    const environment = databaseEnvironment({ env: this.env });
    // On dev the address may come from `stackra dev`; no address fails here, before any runner loads.
    const address = devDatabaseAddress(environment, io.cwd);
    if (!address.found) throw new CommandError(address.line);
    if (address.line !== undefined) io.output.info(address.line);
    const runner = await loadDatabaseRunner(io.cwd);
    // The runner reads the connection from the environment only, so a found address is set there while it runs.
    const { applied } = await withProcessEnv(address.env, () =>
      runner.migrate({ cwd: io.cwd, environment }),
    );
    if (applied.length === 0) io.output.info(`db migrate (${environment}): no pending migrations`);
    else {
      io.output.success(`db migrate (${environment}): applied ${applied.length}`);
      io.output.list(applied);
    }
    return { environment, applied };
  }
}
