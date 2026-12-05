/**
 * Stackra file contract:
 * Purpose: `SEED_PACK_COMMAND`, `stackra seed-pack <product> [--profile minimal|demo|test] [--env <environment>]
 *          [--check] [--allow-production]`: reads and checks `seed-pack:<product>`; with `--check` it reports each
 *          profile and stops; otherwise it plans the profile against what the member's seed runner already stores and
 *          writes only new records and seed-owned records whose content changed, never a record a tenant changed, then
 *          runs the member's seeders of the same profile and environment (`runDbSeed`, STA-1709), so runway's preview
 *          step and the testbed seed both with one call.
 * Boundary: runs in the member's folder through its own `@stackra/database/node`; the CLI holds no database driver
 *           and decides no value: the rows are the pack's data. On `dev` without `DATABASE_DIRECT_URL` or
 *           `DATABASE_URL` the address is resolved once, before anything connects (`devDatabaseAddress`): the records'
 *           runner calls run with it set (`withProcessEnv`) and the seeders get the same one, so its line prints once;
 *           with no dev session running it prints one line and answers 1, touching no database (STA-3299).
 * Runtime: node
 * Governing contract: ADR 0325 (decision 7: seeds are resumable and tested); ADR 0190 (decision 1: profiles);
 *                     config-model section 6 (owner principle "configuration, not code"); ADR 0282 (decision 3);
 *                     STA-3299 (review H1).
 */
import { SEED_PROFILES } from "#node/constants/seed-profiles.constant";
import { CliUsageError } from "#node/errors/cli-usage.error";
import { checkSeedGuard } from "#node/functions/check-seed-guard.function";
import { databaseEnvironment } from "#node/functions/database-environment.function";
import { devDatabaseAddress } from "#node/functions/dev-database-address.function";
import { findSeedPack } from "#node/functions/find-seed-pack.function";
import { loadSeedRunner } from "#node/functions/load-seed-runner.function";
import { planSeed } from "#node/functions/plan-seed.function";
import { readSeedPack } from "#node/functions/read-seed-pack.function";
import { runDbSeed } from "#node/functions/run-db-seed.function";
import { seedRecordsFor } from "#node/functions/seed-records-for.function";
import { withProcessEnv } from "#node/functions/with-process-env.function";
import type { CliCommand } from "#node/types/cli-command.type";

/** The `stackra seed-pack` command. */
export const SEED_PACK_COMMAND: CliCommand = {
  name: "seed-pack",
  summary: "Check a product's seed pack, or seed one profile without touching tenant values",
  usage: `stackra seed-pack <product> [--profile ${Object.keys(SEED_PROFILES).join("|")}] [--env <environment>] [--check] [--allow-production]`,
  options: {
    profile: { type: "string" },
    env: { type: "string" },
    check: { type: "boolean" },
    "allow-production": { type: "boolean" },
  },
  positionals: true,
  async run({ cwd, positionals, values, io }) {
    const [product, ...extra] = positionals;
    if (product === undefined)
      throw new CliUsageError("name the product: stackra seed-pack <product>");
    if (extra.length > 0) throw new CliUsageError(`unexpected argument: ${extra[0]}`);
    const pack = readSeedPack(findSeedPack(cwd, product));

    if (values["check"] === true) {
      io.out(`${pack.key}@${pack.version}: valid\n`);
      for (const profile of Object.keys(SEED_PROFILES)) {
        const records = seedRecordsFor(pack, profile);
        const rows = records.reduce((total, record) => total + record.rows.length, 0);
        io.out(`  ${profile}  ${records.length} records, ${rows} rows\n`);
      }
      return 0;
    }

    const profile = typeof values["profile"] === "string" ? values["profile"] : "minimal";
    // the seeders run after the records: a run their guard refuses writes neither
    checkSeedGuard({
      profile,
      environment: databaseEnvironment(values),
      allowProduction: values["allow-production"] === true,
    });
    const records = seedRecordsFor(pack, profile);
    const environment = databaseEnvironment(values);
    // Before anything connects: on dev the address may come from `stackra dev`, and none refuses here.
    const address = devDatabaseAddress(environment, cwd);
    if (!address.found) {
      io.err(`${address.line}\n`);
      return 1;
    }
    if (address.line !== undefined) io.out(`${address.line}\n`);
    const runner = await loadSeedRunner(cwd);
    // The runner reads the connection from the environment only, so a found address is set there while it runs.
    const { plan, written } = await withProcessEnv(address.env, async () => {
      const planned = planSeed(
        records,
        await runner.seedState({ cwd, environment, pack: pack.key }),
      );
      const changes = [...planned.insert, ...planned.update];
      const applied =
        changes.length === 0
          ? { written: [] as readonly string[] }
          : await runner.applySeed({
              cwd,
              environment,
              pack: pack.key,
              version: pack.version,
              profile,
              records: changes,
            });
      return { plan: planned, written: applied.written };
    });
    io.out(
      `${pack.key}@${pack.version} ${profile} (${environment}): ${plan.insert.length} new, ${plan.update.length} updated, ` +
        `${plan.unchanged.length} current, ${plan.kept.length} kept as the tenant changed them\n` +
        written.map((id) => `  ${id}\n`).join(""),
    );
    return runDbSeed({
      cwd,
      profile,
      environment,
      io,
      allowProduction: values["allow-production"] === true,
      // The same address, already printed, so the seeders reach the same database and the line shows once.
      address,
    });
  },
};
