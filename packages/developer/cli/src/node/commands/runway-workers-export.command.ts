/**
 * Stackra file contract:
 * Purpose: `RunwayWorkersExportCommand`, `stackra runway workers:export --env <environment> [--member <key>]`: exports
 *          the Cloudflare Workers build of each generated service member of `targets.cloudflare-workers` (ADR 0542):
 *          gen writes the member's Workers entry, route table and facts, and Runway writes the id-free build config
 *          beside them (`exportWorkerBuilds`), so `stackra build` bundles it and the `worker` test tier starts it with
 *          no account. It is the first step of a Workers service deploy's plan, and gives the environment and each
 *          member's Worker name and build config as its `--json` data.
 * Boundary: registered on `stackra runway`'s console beside Runway's own commands, because it needs gen, which Runway
 *           never imports (the CLI injects `genWorkerExporter`). Writes only under each member's `.stackra/`; reads no
 *           value.
 * Runtime: node
 * Governing contract: ADR 0542 (decisions 1, 2 and 11); ADR 0529 (decision 4: Runway's commands under `stackra runway`).
 */
import { Command, Option, UsageError, type CommandIo } from "@stackra/console";
import { exportWorkerBuilds } from "@stackra/runway/node";
import { Str } from "@stackra/validation";

import { workspaceRoot } from "#node/functions/workspace-root.function";
import { genWorkerExporter } from "#node/runway-deploy/functions/gen-worker-exporter.function";

/** Exports the Workers build of each generated service member. */
export class RunwayWorkersExportCommand extends Command({
  name: "workers:export",
  bin: true,
  description:
    "Export the Cloudflare Workers build of each generated service member (gen's entry, routes and facts, and the build config)",
  examples: [
    "stackra runway workers:export --env staging",
    "stackra runway workers:export --env production --member example --json",
  ],
}) {
  /** The environment whose Worker names and settings apply. */
  @Option({
    description: "The runway environment (its Worker names and compatibility settings apply)",
  })
  @Str
  env?: string;

  /** The member to export. */
  @Option({
    description:
      "The member key under targets.cloudflare-workers (default: every generated service)",
  })
  @Str
  member?: string;

  /**
   * Exports and resolves with one row per member.
   *
   * @throws UsageError without `--env`.
   */
  async handle(io: CommandIo): Promise<Readonly<Record<string, unknown>>> {
    if (this.env === undefined)
      throw new UsageError("--env is required", "Name the environment the build is for (staging)");
    const root = workspaceRoot(io.cwd);
    const rows = await exportWorkerBuilds({
      root,
      environment: this.env,
      member: this.member,
      exporter: genWorkerExporter({
        out: (text) => io.output.line(text.trimEnd()),
        err: (text) => io.output.warn(text.trimEnd()),
        inherit: false,
      }),
    });
    for (const row of rows) io.output.success(`${row.member}: ${row.worker} (${row.build})`);
    return {
      environment: this.env,
      exported: rows.map(({ member, path, worker, build }) => ({ member, path, worker, build })),
    };
  }
}
