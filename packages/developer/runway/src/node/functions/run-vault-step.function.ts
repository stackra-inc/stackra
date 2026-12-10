/**
 * Stackra file contract:
 * Purpose: `runVaultStep(io, input)`, the shared body of `runway vault ensure <env>` and `runway secrets ensure <env>`
 *          (STA-3858): checks the environment, reads the root runway at the repository root, runs one step of the vault
 *          stage (`deployVault`), prints each line, and answers the exit code: 0 when done, 1 when a secret stays
 *          blocked on a real run or the environment is unknown. `--names` is the dry run: names only, nothing written.
 * Boundary: names only; the stage reads every credential by name from the process environment. A runway with no
 *           `vault` section prints so and answers 0.
 * Runtime: node
 * Governing contract: ADR 0525 (amendments of 2026-12-09); STA-3858; STA-4008.
 */
import { join } from "node:path";

import type { CommandIo } from "@stackra/console";
import { Enum } from "@stackra/contracts";

import { RunwayEnvironment } from "#core/enums/runway-environment.enum";
import type { deployVault } from "#node/functions/deploy-vault.function";
import { readRunway } from "#node/functions/read-runway.function";
import { repositoryRoot } from "#node/functions/repository-root.function";

/**
 * Runs one vault step and answers the exit code.
 *
 * @example
 * return runVaultStep(io, { environment: "staging", names: true, step: "project", stage: deployVault });
 */
export async function runVaultStep(
  io: CommandIo,
  input: {
    readonly environment: string;
    readonly names: boolean;
    readonly step: "project" | "secrets";
    readonly stage: typeof deployVault;
    /** The names `--rotate` makes anew (the secrets step only; STA-4008). */
    readonly rotate?: readonly string[];
  },
): Promise<number> {
  const environments = Enum.values(RunwayEnvironment) as readonly string[];
  if (!environments.includes(input.environment)) {
    io.output.error(
      `${input.environment} is not a runway environment (${environments.join(", ")})`,
    );
    return 1;
  }
  const runway = readRunway(join(repositoryRoot(io.cwd), "runway.yaml"), "root");
  const report = await input.stage({
    runway,
    environment: input.environment,
    steps: [input.step],
    dryRun: input.names,
    log: (line) => io.output.line(line),
    ...(input.rotate === undefined || input.rotate.length === 0 ? {} : { rotate: input.rotate }),
  });
  if (report.project === undefined) {
    io.output.warn("runway.yaml declares no vault section: nothing to provision");
    return 0;
  }
  if (report.stop !== undefined) {
    io.output.error(report.stop);
    return 1;
  }
  const count = (status: string): number =>
    report.changes.filter((change) => change.status === status).length;
  io.output.success(
    input.names
      ? `${report.project}: ${count("would-create")} would be created, ${count("exists")} exist, ${count("blocked")} blocked (nothing written)`
      : `${report.project}: ${count("created")} created, ${count("replaced")} replaced, ${count("exists")} kept, ${count("blocked")} blocked`,
  );
  return 0;
}
