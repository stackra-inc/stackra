/**
 * Stackra file contract:
 * Purpose: `exportWorkerBuilds(input)`, the work of `stackra runway workers:export --env <environment> [--member <key>]`:
 *          for every generated service member of `targets.cloudflare-workers` (one with a `service` block), or the one
 *          named, it asks gen for the member's Workers build through the injected `WorkerExporter` (gen writes the
 *          entry, the routes and the facts under the member's `.stackra/`), checks the facts with
 *          `WORKER_BUILD_FACTS_SCHEMA`, and writes the id-free build config beside them
 *          (`WORKER_SERVICE_FILES.build`, `renderWorkerBuildConfig`) with the environment's Worker name and
 *          compatibility settings, so `stackra build` and the `worker` test tier can bundle and start the Worker with no
 *          account. It answers what it wrote, one row per member.
 * Boundary: reads the root `runway.yaml`; writes only the build config under each member's gitignored `.stackra/worker/`
 *           (gen writes the rest). Never reads a value: the build config holds names only. Refuses, before writing, a
 *           target with no such member and a member with no compatibility date in any layer.
 * Runtime: node
 * Governing contract: ADR 0542 (decisions 1, 2 and 11); ADR 0519 (the settings layers).
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";

import { CLOUDFLARE_WORKERS_SETTINGS_SCHEMA } from "#core/constants/cloudflare-workers-settings-schema.constant";
import { WORKER_BUILD_FACTS_SCHEMA } from "#core/constants/worker-build-facts-schema.constant";
import { WORKER_SERVICE_FILES } from "#core/constants/worker-service-files.constant";
import { RunwayKind } from "#core/enums/runway-kind.enum";
import { RunwayInvalidError } from "#core/errors/runway-invalid.error";
import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import { renderWorkerBuildConfig } from "#core/functions/render-worker-build-config.function";
import { workerNameOf } from "#core/functions/worker-name-of.function";
import { workerSettingsOf } from "#core/functions/worker-settings-of.function";
import type { WorkerExporter } from "#core/types/worker-exporter.type";
import { readRunway } from "#node/functions/read-runway.function";
import type { ExportedWorkerBuild } from "#node/types/exported-worker-build.type";

/** Where the settings live in runway.yaml. */
const SETTINGS_PATH = "targets.cloudflare-workers";

/**
 * Exports the Workers build of each generated service member.
 *
 * @param input - the repository `root`, the `environment` whose Worker names and settings apply, the `member` to export
 *                (every generated service member when unset) and gen's `exporter`.
 * @throws RunwayInvalidError when the target's settings or gen's facts break their schema, or no compatibility date is set.
 * @throws RunwayUnresolvedError when the target has no generated service member (or not the one named).
 * @example
 * await exportWorkerBuilds({ root, environment: "staging", exporter });
 * // [{ member: "example", path: "services/example", worker: "example-staging", build: "services/example/.stackra/worker/wrangler.jsonc", … }]
 */
export async function exportWorkerBuilds(input: {
  readonly root: string;
  readonly environment: string;
  readonly member?: string | undefined;
  readonly exporter: WorkerExporter;
}): Promise<ExportedWorkerBuild[]> {
  const { root, environment, exporter } = input;
  const runway = readRunway(join(root, "runway.yaml"), RunwayKind.Root);
  const parsed = CLOUDFLARE_WORKERS_SETTINGS_SCHEMA.safeParse(
    runway.targets?.["cloudflare-workers"],
  );
  if (!parsed.success)
    throw new RunwayInvalidError(
      "runway.yaml",
      parsed.error.issues.map((issue) => ({
        path: [SETTINGS_PATH, ...issue.path.map(String)].join("."),
        message: issue.message,
      })),
    );
  const settings = parsed.data;
  const members = Object.entries(settings.members).filter(
    ([key, member]) =>
      member.service !== undefined && (input.member === undefined || input.member === key),
  );
  if (members.length === 0)
    throw new RunwayUnresolvedError(
      `${SETTINGS_PATH}.members has no generated service member${input.member === undefined ? "" : ` named ${input.member}`}: give it a \`service\` block (ADR 0542)`,
    );
  const exported: ExportedWorkerBuild[] = [];
  for (const [key, member] of members) {
    const service = member.service;
    if (service === undefined) continue;
    const operational = workerSettingsOf(settings, key, environment);
    if (operational.compatibilityDate === undefined)
      throw new RunwayInvalidError("runway.yaml", [
        {
          path: `${SETTINGS_PATH}.compatibilityDate`,
          message: "Set a compatibility date (the target's, or the member's) for the Workers build",
        },
      ]);
    const source = join(member.path, WORKER_SERVICE_FILES.facts);
    const checked = WORKER_BUILD_FACTS_SCHEMA.safeParse(await exporter(root, member.path));
    if (!checked.success)
      throw new RunwayInvalidError(
        source,
        checked.error.issues.map((issue) => ({
          path: issue.path.map(String).join("."),
          message: issue.message,
        })),
      );
    const facts = checked.data;
    const worker = workerNameOf(service.name, key, environment);
    const build = join(member.path, WORKER_SERVICE_FILES.build);
    const file = join(root, build);
    const config = renderWorkerBuildConfig(facts, {
      name: worker,
      compatibilityDate: operational.compatibilityDate,
      // wrangler resolves `main` from the config's folder.
      main: relative(dirname(file), join(root, member.path, facts.main)),
      compatibilityFlags: operational.compatibilityFlags,
      service,
      // The queue names the deploy of this environment binds, so a local run reads the same ones.
      environment,
      member: key,
    });
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(
      file,
      [
        `// Generated by \`stackra runway workers:export --env ${environment}\` from ${WORKER_SERVICE_FILES.facts} and runway.yaml.`,
        "// Names only, no id and no secret: the bundle `stackra build` makes and the `worker` test tier start from it.",
        "// Do not edit; export again. The deploy config is rendered with the environment's ids at deploy (ADR 0542).",
        JSON.stringify(config, null, 2),
        "",
      ].join("\n"),
    );
    exported.push({ member: key, path: member.path, worker, facts, build });
  }
  return exported;
}
