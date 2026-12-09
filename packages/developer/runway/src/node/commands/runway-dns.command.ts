/**
 * Stackra file contract:
 * Purpose: `RunwayDnsCommand`, `runway dns <action> <environment>` (STA-3856, owner ruling 2026-12-09 "yes runway owns
 *          dns"): the DNS records and tunnel ingress rules of the hostnames the root runway declares under
 *          `providers.cloudflare.tunnels`: `plan` shows each record and rule (create, adopt, update, delete, refuse,
 *          keep) before anything is written, `apply` writes them, `drift` exits 1 when Cloudflare differs, and
 *          `status` gives one row per hostname. The work is `runDns`'s.
 * Boundary: a thin shell over `runDns`; it prints hosts, targets and ids only. Credentials come from the job's
 *           environment by name (`CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_API_TOKEN_READ`, `CLOUDFLARE_ACCOUNT_ID`), never
 *           from a flag. A production apply needs `--confirm <project>-production`.
 * Runtime: node
 * Governing contract: STA-3856; ADR 0352 (decision 6: plan before apply).
 */
import { Argument, Command, Option, type CommandIo } from "@stackra/console";

import { RunwayInvalidError } from "#core/errors/runway-invalid.error";
import { DNS_ACTIONS } from "#node/constants/dns-actions.constant";
import { repositoryRoot } from "#node/functions/repository-root.function";
import { runDns } from "#node/functions/run-dns.function";
import type { DnsAction } from "#node/types/dns-action.type";
import type { DnsRunOptions } from "#node/types/dns-run-options.type";

/** Runs one `runway dns` action. */
export class RunwayDnsCommand extends Command({
  name: "dns",
  bin: true,
  description:
    "Plan, apply, drift-check or show the DNS records and tunnel ingress rules of the hostnames runway.yaml declares",
  examples: [
    "runway dns plan staging",
    "runway dns apply staging",
    "runway dns drift production",
    "runway dns apply production --confirm figentra-production",
  ],
}) {
  /** The action, one of `DNS_ACTIONS`. */
  @Argument({ description: `The action (${DNS_ACTIONS.join(", ")})` })
  action!: string;

  /** The environment whose hostnames are planned or applied. */
  @Argument({
    description: "The environment (staging, production, …)",
    optional: true,
  })
  environment = "";

  /** The owner's confirmation for a production apply. */
  @Option({ description: "apply in production: <project>-production" })
  confirm = "";

  /** The runner; a test replaces it. */
  run: typeof runDns = runDns;

  /** The DNS and tunnel ports; unset, the Cloudflare API drivers. A test sets the memory drivers. */
  ports?: DnsRunOptions["ports"];

  /**
   * Runs the action and resolves with its exit code.
   *
   * @throws RunwayInvalidError for an unknown action or a missing environment.
   */
  async handle(io: CommandIo): Promise<number> {
    if (!(DNS_ACTIONS as readonly string[]).includes(this.action))
      throw new RunwayInvalidError("runway dns", [
        { path: "action", message: `expected one of ${DNS_ACTIONS.join(", ")}` },
      ]);
    if (this.environment === "")
      throw new RunwayInvalidError("runway dns", [
        { path: "environment", message: "is required (runway dns <action> <environment>)" },
      ]);
    const report = await this.run({
      action: this.action as DnsAction,
      root: repositoryRoot(io.cwd),
      environment: this.environment,
      ...(this.confirm === "" ? {} : { confirm: this.confirm }),
      ...(this.ports === undefined ? {} : { ports: this.ports }),
      log: (line) => io.output.line(line),
    });
    return report.exitCode;
  }
}
