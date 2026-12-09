/**
 * Stackra file contract:
 * Purpose: `RunwayResourcesCommand`, `runway resources <plan|apply> <env> [--names]` (STA-3856, plan gap G5): the
 *          Cloudflare queues (with their dead letter queues), R2 buckets and KV namespaces a product's Worker members
 *          declare (`readCloudflareResourcePlan`), compared with the account (`plan`) or created when missing (`apply`,
 *          `provisionCloudflareResources`). `--names` prints the plan and calls nothing. An applied run records the
 *          bucket names and namespace ids in `.stackra/runway/cloudflare-resources.<env>.json`
 *          (`writeCloudflareResourceIds`), which the Workers deploy of `stackra runway up` reads as its variables.
 * Boundary: a thin shell over the plan reader and `provisionCloudflareResources`. It prints names and ids only, never
 *           a credential; the `cloudflare-api` driver reads `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN` from the
 *           run's environment by name. Never deletes anything. Hyperdrive stays with `runway data apply`.
 * Runtime: node
 * Governing contract: ADR 0542 (decisions 3 and 4); ADR 0544 (decision 8, `runway data`'s command shape); ADR 0506
 *                     (decision 8); STA-3856.
 */
import { Argument, Command, Option, type CommandIo } from "@stackra/console";

import { RunwayInvalidError } from "#core/errors/runway-invalid.error";
import type { CloudflareResources } from "#core/ports/cloudflare-resources.port";
import { CloudflareApiResourcesDriver } from "#node/drivers/cloudflare-api-resources.driver";
import { provisionCloudflareResources } from "#node/functions/provision-cloudflare-resources.function";
import { readCloudflareResourcePlan } from "#node/functions/read-cloudflare-resource-plan.function";
import { repositoryRoot } from "#node/functions/repository-root.function";
import { writeCloudflareResourceIds } from "#node/functions/write-cloudflare-resource-ids.function";

/** The actions the command runs. */
const ACTIONS = ["plan", "apply"] as const;

/** Plans or creates an environment's Cloudflare queues, R2 buckets and KV namespaces. */
export class RunwayResourcesCommand extends Command({
  name: "resources",
  bin: true,
  description:
    "Plan or create the Cloudflare queues (and dead letter queues), R2 buckets and KV namespaces the Worker members declare; never deletes",
  examples: [
    "runway resources apply staging --names",
    "runway resources plan staging",
    "runway resources apply staging",
  ],
}) {
  /** `plan` (compare with the account) or `apply` (create what is missing). */
  @Argument({ description: `The action (${ACTIONS.join(", ")})` })
  action!: string;

  /** The environment whose resources are ensured. */
  @Argument({ description: "The environment (preview, staging, production)" })
  environment!: string;

  /** Print the plan and call nothing: no login needed. */
  @Option({ description: "Print the names the run would ensure and call nothing (a dry run)" })
  names = false;

  /** The account; a test replaces it. */
  resources: CloudflareResources = new CloudflareApiResourcesDriver();

  /** The run's environment, for bucket names a variable gives; a test replaces it. */
  env: Readonly<Record<string, string | undefined>> = process.env;

  /**
   * Prints each resource's state and resolves with 0.
   *
   * @throws RunwayInvalidError for an unknown action or a plan with problems; RunwayUnresolvedError for an unknown
   *         environment, an ambiguous KV title or a failed call.
   */
  async handle(io: CommandIo): Promise<number> {
    if (!(ACTIONS as readonly string[]).includes(this.action))
      throw new RunwayInvalidError("runway resources", [
        { path: "action", message: `expected one of ${ACTIONS.join(", ")}` },
      ]);
    const root = repositoryRoot(io.cwd);
    const plan = readCloudflareResourcePlan(root, this.environment, this.env);
    const mode = this.names ? "names" : this.action === "plan" ? "plan" : "apply";
    const report = await provisionCloudflareResources(plan, {
      resources: this.resources,
      mode,
      log: (line) => io.output.line(line),
    });
    if (mode === "apply") io.output.line(`wrote ${writeCloudflareResourceIds(root, report)}`);
    for (const [variable, value] of Object.entries(report.variables))
      io.output.line(`${variable}=${value}`);
    return 0;
  }
}
