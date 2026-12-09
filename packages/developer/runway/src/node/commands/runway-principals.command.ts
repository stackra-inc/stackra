/**
 * Stackra file contract:
 * Purpose: `RunwayPrincipalsCommand`, `runway principals <env> [--apply] [--rotate] [--key-days N] [--write]`
 *          (STA-3586): the service principals of one environment from the root runway's `service_principal` resources.
 *          Without `--apply` it prints each principal's ZITADEL service account, the Worker and secret its key goes
 *          into, and what each member accepts, and calls nothing. With `--apply`, in a proved CI job or on a proved runner only (`proveRunner`, ADR 0523 amendment of
 *          2026-12-09), it creates a
 *          missing account for each principal a member of this repository calls with, writes a new account's key file
 *          as that member's Worker secret (every caller's with `--rotate`), and prints the
 *          `identity.service_principals` rows of each receiving member; `--write` also puts them in each member's
 *          `runway.yaml`, for the job to propose as a change.
 * Boundary: names, ids and subjects only in every line; a key file is never printed. The ZITADEL driver reads
 *           `STACKRA_ZITADEL_ISSUER`, `STACKRA_ZITADEL_PROVISIONER_TOKEN` and `STACKRA_ZITADEL_ORGANIZATION_ID` from the
 *           job's environment; wrangler reads the job's Cloudflare login. Deploys nothing.
 * Runtime: node
 * Governing contract: ADR 0209 (decision 3); ADR 0542 (decision 8); ADR 0506 (decision 8: the runway binary's
 *                     commands); ADR 0173; STA-2100; STA-3586; STA-3856.
 */
import { join } from "node:path";

import { Argument, Command, Option, type CommandIo } from "@stackra/console";
import { stringify } from "yaml";

import { SERVICE_PRINCIPAL_SETTINGS } from "#core/constants/service-principal-settings.constant";
import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import { parseRunway } from "#core/functions/parse-runway.function";
import { servicePrincipalPlan } from "#core/functions/service-principal-plan.function";
import type { ServiceAccounts } from "#core/ports/service-accounts.port";
import type { VaultWriter } from "#core/ports/vault-writer.port";
import type { ServiceRunway } from "#core/types/service-runway.type";
import { WranglerWorkerSecretsDriver } from "#node/drivers/wrangler-worker-secrets.driver";
import { ZitadelServiceAccountsDriver } from "#node/drivers/zitadel-service-accounts.driver";
import { provisionServicePrincipals } from "#node/functions/provision-service-principals.function";
import { readRunway } from "#node/functions/read-runway.function";
import { readRunways } from "#node/functions/read-runways.function";
import { repositoryRoot } from "#node/functions/repository-root.function";
import { writeServicePrincipalRows } from "#node/functions/write-service-principal-rows.function";

/** Provisions an environment's service principals. */
export class RunwayPrincipalsCommand extends Command({
  name: "principals",
  bin: true,
  description:
    "Plan, or in CI apply, the service principals of runway.yaml: ZITADEL service accounts, their keys as Worker secrets, and the callers each service accepts",
  examples: [
    "runway principals production",
    "runway principals production --apply --write",
    "runway principals staging --apply --rotate --key-days 90",
  ],
}) {
  /** The environment whose principals are provisioned. */
  @Argument({ description: "The environment (preview, staging, production)" })
  environment!: string;

  /** Create accounts and write keys; a proved CI job only. */
  @Option({
    description: "Create missing accounts and write new keys (CI only); without it, print the plan",
  })
  apply = false;

  /** Issue a new key for every caller, not only for a new account. */
  @Option({ description: "With --apply: issue and write a new key for every caller" })
  rotate = false;

  /** How long an issued key lives, in days. */
  @Option({
    description: `With --apply: how long an issued key lives, in days (default ${SERVICE_PRINCIPAL_SETTINGS.keyLifetimeDays})`,
  })
  keyDays?: string;

  /** Write the rows into each receiving member's runway.yaml. */
  @Option({ description: "With --apply: put each member's accepted callers in its runway.yaml" })
  write = false;

  /** The identity provider's service accounts; a test replaces them. */
  accounts: ServiceAccounts = new ZitadelServiceAccountsDriver();

  /** Where key files go; a test replaces it. */
  secrets: VaultWriter = new WranglerWorkerSecretsDriver();

  /** A test's answer to "is this a proved CI job or runner"; `proveRunner` answers it by default. */
  ci: boolean | undefined = undefined;

  /**
   * Prints the plan, or applies it, and resolves with 0.
   *
   * @throws RunwayInvalidError when a runway is not valid or a caller cannot hold its key; RunwayUnresolvedError
   *         when `--write` or `--rotate` comes without `--apply`, outside a proved CI job when applying, or when a
   *         call fails.
   */
  async handle(io: CommandIo): Promise<number> {
    if ((this.write || this.rotate) && !this.apply)
      throw new RunwayUnresolvedError("--write and --rotate need --apply");
    const repository = repositoryRoot(io.cwd);
    const root = readRunway(join(repository, "runway.yaml"), "root");
    const services: Record<string, ServiceRunway> = {};
    const folders: Record<string, string> = {};
    for (const { member, folder, runway } of readRunways(repository).members) {
      if (folder !== "services") continue;
      services[member] = parseRunway("service", runway, `services/${member}/runway.yaml`);
      folders[member] = `services/${member}`;
    }
    const plan = servicePrincipalPlan(root, services, this.environment);
    if (this.secrets instanceof WranglerWorkerSecretsDriver) this.secrets.cwd = repository;
    const { rows } = await provisionServicePrincipals({
      plan,
      github: root.providers?.github,
      providers: root.providers,
      accounts: this.accounts,
      secrets: this.secrets,
      apply: this.apply,
      rotate: this.rotate,
      keyDays: Number(this.keyDays ?? SERVICE_PRINCIPAL_SETTINGS.keyLifetimeDays),
      log: (line) => io.output.line(line),
      ci: this.ci,
    });
    for (const [member, list] of Object.entries(rows)) {
      io.output.line(`${member}: environments.${this.environment}.config:`);
      io.output.line(
        stringify({ [SERVICE_PRINCIPAL_SETTINGS.rowsConfig]: { principals: list } }).trimEnd(),
      );
    }
    if (this.write)
      for (const file of writeServicePrincipalRows(repository, folders, this.environment, rows))
        io.output.line(`wrote ${file}`);
    return 0;
  }
}
