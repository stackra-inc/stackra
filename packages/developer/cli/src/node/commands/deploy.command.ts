/**
 * Stackra file contract:
 * Purpose: `DeployCommand`, `stackra deploy --env <environment>`: deploys a commit to the environment's runway targets, or
 *          with `--product` a built product's surfaces and mobile builds. The body is `DEPLOY_COMMAND`, unchanged.
 *          `--confirm <project>-<environment>` lets it write the environment's Figentra Data changes (STA-3842).
 * Boundary: the environment's approval, lock, data step and secret sync are the body's; no secret value passes through
 *           an argument (`--confirm` holds the project and environment names only).
 * Runtime: node
 * Governing contract: ADR 0482; ADR 0525; ADR 0282 (decision 3); ADR 0506; ADR 0500 (decision 7); STA-2883; ADR 0468
 *                     (`--approved` proves nothing); STA-3462; ADR 0544 (decision 8).
 */
import { Command, Option, type CommandIo } from "@stackra/console";
import { Str } from "@stackra/validation";

import { DEPLOY_COMMAND } from "#node/product/constants/deploy-command.constant";
import { runBody } from "#node/functions/run-body.function";
import type { CliCommand } from "#node/types/cli-command.type";

/** Deploys to an environment. */
export class DeployCommand extends Command({
  name: "deploy",
  description: DEPLOY_COMMAND.summary,
  bin: true,
  examples: [
    "stackra deploy --env staging --dry-run",
    "stackra deploy --product --env preview --pr 42",
  ],
}) {
  /** The body it runs, unchanged; every option the body reads is a field here. */
  static readonly body: CliCommand = DEPLOY_COMMAND;

  /** Deploy a built product's surfaces and mobile builds instead of the runway targets */
  @Option({
    description:
      "Deploy a built product's surfaces and mobile builds instead of the runway targets",
  })
  product = false;

  /** The environment: dev, preview, staging or production */
  @Option({ description: "The environment: dev, preview, staging or production" })
  @Str
  env?: string;

  /** Only these target kinds, comma-separated */
  @Option({ description: "Only these target kinds, comma-separated" })
  @Str
  kind?: string;

  /** Only these members, comma-separated */
  @Option({ description: "Only these members, comma-separated" })
  @Str
  member?: string;

  /** The commit to deploy (default: HEAD) */
  @Option({ description: "The commit to deploy (default: HEAD)" })
  @Str
  sha?: string;

  /** The owner's <project>-<environment>: write the environment's Figentra Data changes (STA-3842) */
  @Option({
    description:
      "Write the environment's Figentra Data changes: the owner types <project>-<environment>, such as pay-staging",
  })
  @Str
  confirm?: string;

  /** Deprecated and ignored: the secret sync always reads the job's environment (ADR 0525) */
  @Option({
    description:
      "Deprecated and ignored: the secret sync always reads the job's environment (ADR 0525)",
  })
  fromEnv = false;

  /** Plan only; deploy nothing */
  @Option({ description: "Plan only; deploy nothing" })
  dryRun = false;

  /** With --product: the web surfaces only */
  @Option({ description: "With --product: the web surfaces only" })
  surfacesOnly = false;

  /** With --product: the mobile builds only */
  @Option({ description: "With --product: the mobile builds only" })
  mobileOnly = false;

  /**
   * Still parsed so older jobs run; it proves nothing. The job's GitHub OIDC token proves the environment's approval
   * (ADR 0468, STA-2100), so the description says the flag is ignored, as `stackra promote` does (F-03 of the 0.34.0
   * CLI test matrix: this one read as if the flag were the approval).
   */
  @Option({
    description:
      "Ignored: the job's GitHub OIDC token proves the environment's approval (ADR 0468)",
  })
  approved = false;

  /** With --product: the product's first release */
  @Option({ description: "With --product: the product's first release" })
  firstRelease = false;

  /** With --product: the pull request a preview belongs to */
  @Option({ description: "With --product: the pull request a preview belongs to" })
  @Str
  pr?: string;

  /** With --product: the bucket the assets go to */
  @Option({ description: "With --product: the bucket the assets go to" })
  @Str
  assetsBucket?: string;

  /** With --product: the origin the assets are served from */
  @Option({ description: "With --product: the origin the assets are served from" })
  @Str
  assetsOrigin?: string;

  /** With --product: the KV namespace of the edge */
  @Option({ description: "With --product: the KV namespace of the edge" })
  @Str
  kvNamespace?: string;

  /** With --product: the surface majors served, surface@major comma-separated */
  @Option({
    description: "With --product: the surface majors served, surface@major comma-separated",
  })
  @Str
  served?: string;

  /** With --product: the scopes that get the canary, comma-separated */
  @Option({ description: "With --product: the scopes that get the canary, comma-separated" })
  @Str
  canaryScopes?: string;

  /** With --product: the region */
  @Option({ description: "With --product: the region" })
  @Str
  region?: string;

  /** Deploys; the exit code is the deploy's. */
  handle(io: CommandIo): Promise<number> {
    return runBody(io, DEPLOY_COMMAND, {
      values: {
        product: this.product,
        env: this.env,
        kind: this.kind,
        member: this.member,
        sha: this.sha,
        confirm: this.confirm,
        "from-env": this.fromEnv,
        "dry-run": this.dryRun,
        "surfaces-only": this.surfacesOnly,
        "mobile-only": this.mobileOnly,
        approved: this.approved,
        "first-release": this.firstRelease,
        pr: this.pr,
        "assets-bucket": this.assetsBucket,
        "assets-origin": this.assetsOrigin,
        "kv-namespace": this.kvNamespace,
        served: this.served,
        "canary-scopes": this.canaryScopes,
        region: this.region,
      },
    });
  }
}
