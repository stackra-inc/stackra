/**
 * Stackra file contract:
 * Purpose: `RunwayVaultEnsureCommand`, `runway vault ensure <env> [--names]` (`runway vault:ensure`), gap G4 of the OS
 *          identity staging plan (STA-3858): from the root runway's `vault` section, creates the product's vault
 *          project, the environment, the folders and each machine identity's membership, idempotent. `--names` lists
 *          what it would create and writes nothing.
 * Boundary: additive only: nothing is deleted, renamed or lowered, and no secret is created, read or printed (that is
 *           `runway secrets ensure`). The vault credentials are read by name from the job's environment
 *           (`INFISICAL_PROVISION_*`, else `INFISICAL_*`).
 * Runtime: node
 * Governing contract: ADR 0525 (amendment of 2026-12-09); STA-3858.
 */
import { Argument, Command, Option, type CommandIo } from "@stackra/console";

import { deployVault } from "#node/functions/deploy-vault.function";
import { runVaultStep } from "#node/functions/run-vault-step.function";

/** Provisions the vault project, folders and identities of an environment. */
export class RunwayVaultEnsureCommand extends Command({
  name: "vault:ensure",
  bin: true,
  description:
    "Create the product's vault project, environment, folders and machine identity memberships from runway.yaml's vault section (idempotent, names only)",
  examples: ["runway vault ensure staging --names", "runway vault ensure staging"],
}) {
  /** The environment whose vault layout is ensured. */
  @Argument({ description: "The environment (dev, preview, staging, production)" })
  environment!: string;

  /** List what would be created; write nothing. */
  @Option({ description: "List what would be created (names only); write nothing" })
  names = false;

  /** The stage; a test replaces it. */
  stage: typeof deployVault = deployVault;

  /**
   * Runs the project step and resolves with the exit code.
   *
   * @throws RunwayUnresolvedError on a real run without the vault credentials, or when the vault refuses a call.
   */
  async handle(io: CommandIo): Promise<number> {
    return runVaultStep(io, {
      environment: this.environment,
      names: this.names,
      step: "project",
      stage: this.stage,
    });
  }
}
