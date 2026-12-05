/**
 * Stackra file contract:
 * Purpose: `runDevSeeders`, the seeding a service's generated boot (`#stackra/boot`) runs in `dev`: once the database,
 *          the bus, the inbox and the workers are connected (the engine applied the migrations before the service
 *          started), and before the relay starts, so in the state `stackra db seed` seeds in, every listed seeder
 *          of the `minimal` profile runs through `runSeeders`, the same runner `stackra db seed` reaches through the
 *          seed entry, with one log line per seeder, ran or skipped as unchanged. The list is gen's
 *          (`#stackra/seeders`): hosted packages in dependency order, then the service's own modules in dependency order.
 * Boundary: `dev` only, where `dev` is what the one environment reader (`runningEnvironment()`) answers: under
 *           `stackra dev`, and also on a host with neither a platform report nor `STACKRA_ENVIRONMENT` (a plain engine
 *           run, or the server entry under bare node), so a self-hosted runtime must set `STACKRA_ENVIRONMENT`, as it
 *           already must for the dev sign-in. Any other answer (`test`, `preview`, `staging`, `production`, or an
 *           empty name) is refused with an error before the ledger is read or a seeder built: the generated boot
 *           already checks the answer, so reaching here elsewhere is a bug, and boot fails rather than write seed data
 *           into a deployment. Idempotent through the seed ledger: a second boot skips every unchanged seeder and
 *           writes nothing. The ledger takes no lock, by design: one `stackra dev` boots one process per member
 *           against its own local database, so two boots never seed one database at once; were they to, an idempotent
 *           seeder converges and a plain insert fails one boot with a unique-key error naming the seeder (review L1). A failing seeder rolls back with its ledger row and rejects with an error that names it, which
 *           fails boot (the entry's top-level await), so `stackra dev` stops with the seeder's name on screen.
 * Runtime: node
 * Governing contract: ADR 0190 (profiles); ADR 0325 (decision 7: seeds are resumable); ADR 0396 (decision 1: the
 *                     seed ledger); the loop 1 amendment of 2026-12-04 (A7, V7: module seeds run in-process at boot
 *                     in `dev`, as the dev owner does).
 */
import type { Container } from "@stackra/container";

import { runSeeders } from "#node/functions/run-seeders.function";
import { seederLedger } from "#node/functions/seeder-ledger.function";
import type { SeedLedger } from "#node/types/seed-ledger.type";
import type { SeederEntry } from "#node/types/seeder-entry.type";

/** The only environment boot seeds in (V7). A deployment, a preview and a test run never seed at boot. */
const SEEDING_ENVIRONMENT = "dev";

/**
 * The profile boot seeds: the reference data every module needs to answer at all (ADR 0190). `demo` and `test` stay
 * on `stackra db seed --profile`, so a developer's own demo rows are never written behind their back.
 */
const BOOT_PROFILE = "minimal";

/** Who the ledger records as having run a seeder at boot. */
const RAN_BY = "boot";

/**
 * Runs the service's `minimal` seeders at boot when the environment reader answers `dev`.
 *
 * @param options.environment - the running environment, from the one reader (`runningEnvironment()`).
 * @returns the keys that ran and the keys skipped as unchanged, in run order.
 * @throws Error when `environment` is not `dev` (nothing runs), or naming the seeder that failed (with its cause).
 * @example
 * const { seeders } = await import("#stackra/seeders");
 * await runDevSeeders({ container, member: "commerce", seeders, environment: runningEnvironment() });
 */
export async function runDevSeeders(options: {
  readonly container: Pick<Container, "has" | "get">;
  readonly member: string;
  readonly seeders: readonly SeederEntry[];
  readonly environment: string;
  readonly ledger?: SeedLedger;
  readonly out?: (text: string) => void;
}): Promise<{ readonly ran: readonly string[]; readonly skipped: readonly string[] }> {
  // The runtime half of the guard (the emitted boot is the other): checked first, so a refused run touches nothing.
  if (options.environment !== SEEDING_ENVIRONMENT)
    throw new Error(
      `seeding at boot runs only in ${SEEDING_ENVIRONMENT}; this process runs as ${JSON.stringify(options.environment)}. ` +
        "Seed a deployed environment with `stackra db seed --env <name>` instead.",
    );
  const out = options.out ?? ((text: string) => void process.stdout.write(text));
  const prefix = `seed at boot (${SEEDING_ENVIRONMENT}, ${BOOT_PROFILE}):`;
  try {
    return await runSeeders({
      container: options.container,
      member: options.member,
      seeders: options.seeders,
      profile: BOOT_PROFILE,
      ledger: options.ledger ?? seederLedger(),
      ranBy: RAN_BY,
      // The padding lines the keys up the way `stackra db seed` prints them.
      onSeeder: (key, outcome) =>
        out(
          outcome === "ran"
            ? `${prefix} ran      ${key}\n`
            : `${prefix} skipped  ${key} (unchanged)\n`,
        ),
    });
  } catch (error) {
    // The runner's message already names the seeder; the prefix says it was boot that stopped.
    throw new Error(
      `seeding at boot stopped: ${error instanceof Error ? error.message : String(error)}`,
      { cause: error },
    );
  }
}
