/**
 * Stackra file contract:
 * Purpose: `RunwaySecretsEnsureCommand`, `runway secrets ensure <env> [--names]` (`runway secrets:ensure`), gap G3 of
 *          the OS identity staging plan (STA-3858): makes every secret the root runway's `vault.secrets` declares for
 *          the environment exist once: a `generate` secret is made by its format when absent, a `from` secret is copied
 *          from its owner, a `scope: platform` secret is copied into each consumer, and each one a Worker member binds
 *          through the Secrets Store is copied there. `--names` lists what it would create and writes nothing.
 * Boundary: create only, never overwrite, never print a value or its length. Credentials by name from the job's
 *           environment: the vault's (`INFISICAL_PROVISION_*`, else `INFISICAL_*`) and, for store copies,
 *           `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` and each member's store id variable. Exit 1 when a secret
 *           stays blocked (its owner has not made it).
 * Runtime: node
 * Governing contract: ADR 0525 (amendment of 2026-12-09); ADR 0542 (decision 8); ADR 0173; STA-3858.
 */
import { Argument, Command, Option, type CommandIo } from "@stackra/console";

import { deployVault } from "#node/functions/deploy-vault.function";
import { runVaultStep } from "#node/functions/run-vault-step.function";

/** Makes the declared secrets of an environment exist. */
export class RunwaySecretsEnsureCommand extends Command({
  name: "secrets:ensure",
  bin: true,
  description:
    "Create every missing secret runway.yaml's vault section declares (generated, copied from an owner, copied to consumers and the Secrets Store); never overwrites or prints a value",
  examples: ["runway secrets ensure staging --names", "runway secrets ensure staging"],
}) {
  /** The environment whose secrets are ensured. */
  @Argument({ description: "The environment (dev, preview, staging, production)" })
  environment!: string;

  /** List what would be created; write nothing. */
  @Option({ description: "List what would be created (names only); write nothing" })
  names = false;

  /** The stage; a test replaces it. */
  stage: typeof deployVault = deployVault;

  /**
   * Runs the secrets step and resolves with the exit code.
   *
   * @throws RunwayUnresolvedError on a real run without the credentials it needs, or when the vault or store refuses.
   */
  async handle(io: CommandIo): Promise<number> {
    return runVaultStep(io, {
      environment: this.environment,
      names: this.names,
      step: "secrets",
      stage: this.stage,
    });
  }
}
