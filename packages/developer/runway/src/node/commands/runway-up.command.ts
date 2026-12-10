/**
 * Stackra file contract:
 * Purpose: `RunwayUpCommand`, `runway up <env> --product <key> [--names | --plan] [--from <stage> | --only <stage>]
 *          [--dns-applied] [--confirm <product>-production] [--skip-unavailable]` (STA-3856, owner ruling 2026-12-09:
 *          "runway run should handle all e2e"): takes a product from nothing to live in one command. It runs the twelve
 *          stages of `runwayUpStages` in order through `runRunwayUp` (runner proof, vault, secrets, DNS, host services,
 *          identity, data, Cloudflare resources, principals, secret sync, deploy, smoke), each idempotent; stops at the
 *          first stage that fails, waits for the owner (DNS) or is not in this version; keeps a resume file under
 *          `.stackra/runway-up/`, so the next run resumes from that stage; and prints a per-stage summary.
 *          `--names` (or `--plan`) lists what each stage would create, names only, and changes nothing. Production runs
 *          only with the owner's `--confirm <product>-production`. Exit codes: 0 done, 1 a stage failed or is not
 *          available, 2 a usage error, 3 waiting for the owner (apply the printed DNS records, then rerun with
 *          `--dns-applied`).
 * Boundary: names only in every line. The command checks that `--product` is the root runway's `project`, so it never
 *           runs a product from another repository's checkout. Each stage's drivers read credentials by name from the
 *           job's environment, as the commands they come from do; DNS is planned, never applied. `stackra runway`
 *           (the CLI) puts the deploy in through `hostOverrides`, since the deploy needs gen.
 * Runtime: node
 * Governing contract: STA-3856; ADR 0506 (decision 8: the runway binary's commands); ADR 0529 (decision 4); ADR 0544
 *                     (decision 8); STA-3586; ADR 0525; ADR 0542 (amendment of 2026-12-09).
 */
import { join } from "node:path";

import { Argument, Command, Option, UsageError, type CommandIo } from "@stackra/console";
import { Str } from "@stackra/validation";

import { RUNWAY_UP_STAGE_NAMES } from "#core/constants/runway-up-stage-names.constant";
import { runRunwayUp } from "#core/functions/run-runway-up.function";
import { runwayUpSummary } from "#core/functions/runway-up-summary.function";
import type { GatewayProbe } from "#core/ports/gateway-probe.port";
import type { RunwayUpStateStore } from "#core/ports/runway-up-state-store.port";
import type { ServiceAccounts } from "#core/ports/service-accounts.port";
import type { VaultWriter } from "#core/ports/vault-writer.port";
import type { RunwayUpStageName } from "#core/types/runway-up-stage-name.type";
import type { RunwayUpStage } from "#core/types/runway-up-stage.type";
import { FetchGatewayProbeDriver } from "#node/drivers/fetch-gateway-probe.driver";
import { FileRunwayUpStateStoreDriver } from "#node/drivers/file-runway-up-state-store.driver";
import { WranglerWorkerSecretsDriver } from "#node/drivers/wrangler-worker-secrets.driver";
import { ZitadelServiceAccountsDriver } from "#node/drivers/zitadel-service-accounts.driver";
import { readRunway } from "#node/functions/read-runway.function";
import { repositoryRoot } from "#node/functions/repository-root.function";
import { runwayUpStages } from "#node/functions/runway-up-stages.function";

/** `value` as a stage name, or a usage error naming `flag`. */
function stageOf(flag: string, value: string | undefined): RunwayUpStageName | undefined {
  if (value === undefined) return undefined;
  if ((RUNWAY_UP_STAGE_NAMES as readonly string[]).includes(value))
    return value as RunwayUpStageName;
  throw new UsageError(
    `${flag} ${value} is not a stage`,
    `Name one of ${RUNWAY_UP_STAGE_NAMES.join(", ")}`,
  );
}

/** Takes a product from nothing to live. */
export class RunwayUpCommand extends Command({
  name: "up",
  bin: true,
  description:
    "Take a product from nothing to live in one run: vault, secrets, DNS plan, host services, identity, data, resources, principals, secret sync, deploy and smoke, resumable",
  examples: [
    "runway up staging --product os --names",
    "runway up staging --product os",
    "runway up staging --product os --dns-applied",
    "runway up staging --product os --only smoke",
    "runway up production --product os --confirm os-production",
  ],
}) {
  /**
   * The stages a host puts in place of the built ones, by name, for every run: `stackra runway` sets it to put the
   * deploy in (`stackra deploy` needs gen, which Runway never imports). A G-lane's release puts its stage in
   * `runwayUpStages` itself.
   */
  static hostOverrides:
    | ((io: CommandIo) => Partial<Record<RunwayUpStageName, RunwayUpStage>>)
    | undefined = undefined;

  /** The environment the product goes live in. */
  @Argument({ description: "The environment (staging, production, …)" })
  environment!: string;

  /** The product key, which must be the root runway's `project`. */
  @Option({ description: "The product key: the root runway.yaml's project (os, billing, pay)" })
  @Str
  product?: string;

  /** List what each stage would create, names only; change nothing. */
  @Option({ description: "List what each stage would create, names only; change nothing" })
  names = false;

  /** The same as `--names`. */
  @Option({ description: "The same as --names" })
  plan = false;

  /** Start at this stage, whatever the resume file says. */
  @Option({
    description: `Start at this stage (${RUNWAY_UP_STAGE_NAMES.join(", ")}), whatever the last run left`,
  })
  @Str
  from?: string;

  /** Run this stage only. */
  @Option({ description: "Run this one stage only" })
  @Str
  only?: string;

  /** The owner has applied the DNS records the last run printed. */
  @Option({ description: "The owner has applied the DNS records the DNS stage printed" })
  dnsApplied = false;

  /** The owner's confirmation of a production run. */
  @Option({ description: "Production only: the owner types <product>-production" })
  @Str
  confirm?: string;

  /** Record a stage this version does not have and go on. */
  @Option({
    description:
      "Record a stage this version of Runway does not have yet and go on, instead of stopping there",
  })
  skipUnavailable = false;

  /** The identity provider's service accounts; a test replaces them. */
  accounts: ServiceAccounts = new ZitadelServiceAccountsDriver();

  /** Where principal keys go; a test replaces it. */
  secrets: VaultWriter = new WranglerWorkerSecretsDriver();

  /** The smoke stage's GET; a test replaces it. */
  probe: GatewayProbe = new FetchGatewayProbeDriver();

  /** The resume file store; the file driver under the repository root when unset. */
  store: RunwayUpStateStore | undefined = undefined;

  /** A test's answer to "is this a proved CI job"; the GitHub OIDC token answers it by default. */
  ci: boolean | undefined = undefined;

  /** Stages put in place of the built ones, by name: the host's by default; a test returns fakes. */
  overrides(io: CommandIo): Partial<Record<RunwayUpStageName, RunwayUpStage>> {
    return RunwayUpCommand.hostOverrides?.(io) ?? {};
  }

  /**
   * Runs (or plans) the stages, prints the summary, and resolves with the exit code.
   *
   * @throws UsageError without `--product`, with a `--product` that is not the root runway's project, a stage flag
   *         that names no stage, or a `--confirm` outside production; RunwayUnresolvedError for production without the
   *         owner's confirmation; RunwayInvalidError for a runway that is not valid.
   */
  async handle(io: CommandIo): Promise<number> {
    const product = this.product ?? "";
    if (product === "")
      throw new UsageError(
        "--product is required",
        "Name the product: its runway.yaml project (os)",
      );
    const repository = repositoryRoot(io.cwd);
    const runway = readRunway(join(repository, "runway.yaml"), "root");
    if (runway.project !== product)
      throw new UsageError(
        `--product ${product} is not this repository's product (${runway.project})`,
        "Run it from the product's own checkout, or name its project",
      );
    const production = this.environment === "production";
    const confirmation = this.confirm === "" ? undefined : this.confirm;
    if (confirmation !== undefined && !production)
      throw new UsageError(
        "--confirm is for production only",
        `A ${this.environment} run needs no confirmation`,
      );
    const from = stageOf("--from", this.from);
    const only = stageOf("--only", this.only);
    // The resume file store under the repository root, unless a test gave one.
    const fileStore = new FileRunwayUpStateStoreDriver();
    fileStore.repository = repository;
    const stages = runwayUpStages({
      accounts: this.accounts,
      secrets: this.secrets,
      probe: this.probe,
      ...(this.ci === undefined ? {} : { ci: this.ci }),
      overrides: this.overrides(io),
    });
    const report = await runRunwayUp({
      stages,
      store: this.store ?? fileStore,
      plan: this.names || this.plan,
      ...(from === undefined ? {} : { from }),
      ...(only === undefined ? {} : { only }),
      skipUnavailable: this.skipUnavailable,
      context: {
        repository,
        product,
        environment: this.environment,
        runway,
        production,
        ...(confirmation === undefined ? {} : { confirmation }),
        dnsApplied: this.dnsApplied,
        log: (line) => io.output.line(line),
      },
    });
    for (const line of runwayUpSummary(report)) io.output.line(line);
    return report.exitCode;
  }
}
