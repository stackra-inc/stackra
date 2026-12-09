/**
 * Stackra file contract:
 * Purpose: `RunwayComposeDeployCommand`, `runway compose deploy <env> [--stack <key,…>] [--names | --apply |
 *          --rollback]` (`compose:deploy`; STA-3856 gap G1): deploys the Compose stacks of the root runway's
 *          `targets.compose.stacks` that run in `<env>` to their SSH hosts, one by one, through `deployCompose`
 *          (`rollbackCompose` with `--rollback`). With no switch, or with `--names`, it prints each stack's names (host,
 *          folder, revision, images, secret names, tunnel route) and touches nothing; `--apply` reads the vault and
 *          deploys, then copies each output a service wrote (ZITADEL's first-instance token as
 *          `STACKRA_ZITADEL_BOOTSTRAP_TOKEN`) into the vault by name; `--rollback` puts each stack's previous good
 *          revision back.
 * Boundary: names, revisions and states only in every line. The ports are the SSH host driver (the deploying
 *           machine's own SSH login), the Infisical reader and writer (the job's machine identity, read from its
 *           environment by name) and the report ingress driver (prints the tunnel route; DNS stays the owner's); a test replaces each
 *           with its memory driver. It stops at the first stack that fails.
 * Runtime: node
 * Governing contract: ADR 0506 (decision 8: the runway binary's commands); ADR 0352 (decision 3); ADR 0173; owner
 *                     ruling of 2026-12-09 (one Runway run, no owner run book); STA-3856.
 */
import { join } from "node:path";

import { Argument, Command, Option, type CommandIo } from "@stackra/console";
import { Str } from "@stackra/validation";

import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import type { ComposeHost } from "#core/ports/compose-host.port";
import type { TunnelIngress } from "#core/ports/tunnel-ingress.port";
import type { VaultReader } from "#core/ports/vault-reader.port";
import type { ComposeStackResult } from "#core/types/compose-stack-result.type";
import type { VaultWriter } from "#core/ports/vault-writer.port";
import { InfisicalVaultReaderDriver } from "#node/drivers/infisical-vault-reader.driver";
import { InfisicalVaultWriterDriver } from "#node/drivers/infisical-vault-writer.driver";
import { ReportTunnelIngressDriver } from "#node/drivers/report-tunnel-ingress.driver";
import { SshComposeHostDriver } from "#node/drivers/ssh-compose-host.driver";
import { composeStackPlansOf } from "#node/functions/compose-stack-plans-of.function";
import { deployCompose } from "#node/functions/deploy-compose.function";
import { readRunway } from "#node/functions/read-runway.function";
import { repositoryRoot } from "#node/functions/repository-root.function";
import { rollbackCompose } from "#node/functions/rollback-compose.function";

/** Deploys an environment's Compose stacks to their SSH hosts. */
export class RunwayComposeDeployCommand extends Command({
  name: "compose:deploy",
  bin: true,
  description:
    "Deploy the Compose stacks of runway.yaml (targets.compose.stacks) to their SSH hosts, with secrets from the vault",
  examples: [
    "runway compose deploy staging --names",
    "runway compose deploy staging --stack zitadel --apply",
    "runway compose deploy staging --stack zitadel --rollback",
  ],
}) {
  /** The environment whose stacks are deployed. */
  @Argument({ description: "The environment (preview, staging, production)" })
  environment!: string;

  /** The stacks to deploy, comma-separated; every stack of the environment when absent. */
  @Option({
    description: "Only these stacks, comma-separated (default: every stack of the environment)",
  })
  @Str
  stack?: string;

  /** Print names only (the default). */
  @Option({ description: "Print each stack's names and touch nothing (the default)" })
  names = false;

  /** Read the vault and deploy. */
  @Option({ description: "Read the secret names from the vault and deploy each stack" })
  apply = false;

  /** Put each stack's previous good revision back. */
  @Option({ description: "Run each stack's previous good revision again and record it as live" })
  rollback = false;

  /** The SSH host driver; a test replaces it. */
  host: ComposeHost | undefined = undefined;

  /** The vault reader; a test replaces it. */
  vault: VaultReader = new InfisicalVaultReaderDriver();

  /** Where a stack's outputs are written, by name; a test replaces it. */
  writer: VaultWriter = new InfisicalVaultWriterDriver();

  /** The tunnel's routes; a test replaces it. */
  ingress: TunnelIngress | undefined = undefined;

  /**
   * Deploys, rolls back or prints each stack, and returns each result (the `--json` data).
   *
   * @throws RunwayUnresolvedError when the switches conflict, a stack is unknown, or a step is refused;
   *         RunwayComposeFailedError when a stack is not healthy.
   */
  async handle(io: CommandIo): Promise<{ stacks: ComposeStackResult[] }> {
    if ([this.names, this.apply, this.rollback].filter(Boolean).length > 1)
      throw new RunwayUnresolvedError("use one of --names, --apply and --rollback");
    const log = (line: string): void => io.output.line(line);
    const repository = repositoryRoot(io.cwd);
    const root = readRunway(join(repository, "runway.yaml"), "root");
    const only = (this.stack ?? "")
      .split(",")
      .map((key) => key.trim())
      .filter((key) => key !== "");
    const plans = composeStackPlansOf(root, this.environment, only);
    if (plans.length === 0) log(`${this.environment} runs no Compose stack`);
    const host = this.host ?? Object.assign(new SshComposeHostDriver(), { log });
    const ingress = this.ingress ?? Object.assign(new ReportTunnelIngressDriver(), { log });
    const deps = {
      host,
      vault: this.vault,
      writer: this.writer,
      ingress,
      apply: this.apply || this.rollback,
      log,
    };
    const stacks: ComposeStackResult[] = [];
    // One stack at a time, stopping at the first failure, so a later stack never runs against a broken earlier one.
    for (const plan of plans)
      stacks.push(
        this.rollback ? await rollbackCompose(plan, deps) : await deployCompose(plan, deps),
      );
    return { stacks };
  }
}
