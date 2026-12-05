/**
 * Stackra file contract:
 * Purpose: `experimentalExportBuildFolder`, the experimental writer of one build folder, `.stackra/build/<group>/`
 *          (loop 1 step 10, STA-3273): the clean export Runway's Compose target builds the image from. It reads the
 *          given service members (`readRuntimeMembers`, plus each package.json's declared `dependencies`), reads the
 *          exact engine version from the root package.json (`stackra.engine`), plans the folder (`planBuildFolder`)
 *          and replaces the folder with the plan: a clean export, so no file of an earlier export or a local install
 *          survives into the image.
 * Boundary: writes only inside `<repository>/.stackra/build/<group>/`, which it deletes first; writes nothing and
 *           leaves the old folder when the plan has a refusal. It never installs: the image build's own stage
 *           installs the pinned packages. Nothing in a default gen run or in the CLI calls it yet: it is exported
 *           from `@stackra/gen/node` under an `experimental` name, like the runtime-folder writer of step 7, until
 *           `stackra gen` wires the build folder behind a runway switch.
 * Runtime: node
 * Governing contract: ADR 0091 (amendments of 2026-12-05); ADR 0352 (gen is Runway's build step); the 2026-12-04 loop 1
 *                     plan, step 10 and item A2.
 */
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

import { BUILD_FOLDER } from "#core/constants/build-folder.constant";
import { planBuildFolder } from "#core/functions/plan-build-folder.function";
import type { BuildMember } from "#core/types/build-member.type";
import { readRuntimeMembers } from "#node/functions/read-runtime-members.function";
import type { BuildExport } from "#node/types/build-export.type";

/** The parsed parts of a package.json the exporter reads. */
type Manifest = { dependencies?: Record<string, string>; stackra?: { engine?: unknown } };

/** The package.json at `folder`. */
function manifestOf(folder: string): Manifest {
  return JSON.parse(readFileSync(join(folder, "package.json"), "utf8")) as Manifest;
}

/**
 * Replaces `.stackra/build/<group>/` with a clean export of the given service members.
 *
 * @param repositoryRoot - the absolute repository root (its package.json names `stackra.engine`).
 * @param memberRoots - the service member folders the group's image hosts, relative to the repository root.
 * @param group - the topology group; `app` (every service in one image) when not given.
 * @returns the folder, the files written and the facts, or the refusals.
 * @example
 * experimentalExportBuildFolder("/work/app", ["services/catalogue", "services/channels"]).facts?.databases;
 * // [{ name: "channels", service: "channels", migrations: "services/channels/migrations" }]
 */
export function experimentalExportBuildFolder(
  repositoryRoot: string,
  memberRoots: readonly string[],
  group = "app",
): BuildExport {
  const folder = `${BUILD_FOLDER.root}/${group}`;
  const engine = manifestOf(repositoryRoot).stackra?.engine;
  const members: BuildMember[] = readRuntimeMembers(repositoryRoot, memberRoots).map((member) => ({
    ...member,
    dependencies: manifestOf(join(repositoryRoot, member.root)).dependencies ?? {},
  }));
  const plan = planBuildFolder(members, typeof engine === "string" ? engine : "", group);
  if (plan.errors.length > 0) return { folder, written: [], errors: plan.errors };

  const root = join(repositoryRoot, folder);
  rmSync(root, { recursive: true, force: true });
  for (const file of plan.files) {
    const path = join(root, file.path);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, file.content);
  }
  return { folder, written: plan.files.map((file) => file.path), facts: plan.facts, errors: [] };
}
