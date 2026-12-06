/**
 * Stackra file contract:
 * Purpose: `experimentalExportBuildFolder`, the experimental writer of one build folder, `.stackra/build/<group>/`
 *          (loop 1 step 10, STA-3273): the clean export Runway's Compose target builds the image from. It reads the
 *          given service members (`readRuntimeMembers`, each package.json's declared `dependencies`), reads the exact
 *          engine version and the package manager from the root package.json (`stackra.engine`, `packageManager`),
 *          the workspace lockfile's main document (`pnpm-lock.yaml`) and the workspace's patches (`patchedDependencies`
 *          of `pnpm-workspace.yaml`, with each patch file), plans the folder (`planBuildFolder`) and replaces the folder with the plan: a clean
 *          export, so no file of an earlier export or a local install survives into the image.
 * Boundary: writes only inside `<repository>/.stackra/build/<group>/`, which it deletes first; writes nothing and
 *           leaves the old folder when the plan has a refusal. It never installs: the image build's own stage
 *           installs the locked packages with a frozen lockfile. A default gen run never calls it; the CLI does, as the
 *           Compose target's first step (`stackra runway compose export`, and the compose provider `stackra deploy`
 *           ships through, STA-3273). Its name keeps the `experimental` prefix until the build folder's shape is
 *           settled for the other targets (ADR 0091, amendment of 2026-12-06, point 3).
 * Runtime: node
 * Governing contract: ADR 0091 (amendments of 2026-12-05 and 2026-12-06); ADR 0352 (gen is Runway's build step);
 *                     the 2026-12-04 loop 1 plan, step 10 and item A2.
 */
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

import { parse, parseAllDocuments } from "yaml";

import { BUILD_FOLDER } from "#core/constants/build-folder.constant";
import { planBuildFolder } from "#core/functions/plan-build-folder.function";
import { readRuntimeMembers } from "#node/functions/read-runtime-members.function";
import type { BuildExport } from "#node/types/build-export.type";

/** The parsed parts of a package.json the exporter reads. */
type Manifest = {
  packageManager?: unknown;
  dependencies?: Record<string, string>;
  stackra?: { engine?: unknown; encore?: unknown };
};

/** The workspace's patch paths by key (`patchedDependencies` of the root `pnpm-workspace.yaml`), and their files. */
function patchesOf(repositoryRoot: string): {
  readonly patches: Record<string, string>;
  readonly files: Record<string, string>;
} {
  const path = join(repositoryRoot, "pnpm-workspace.yaml");
  if (!existsSync(path)) return { patches: {}, files: {} };
  const config = parse(readFileSync(path, "utf8")) as { patchedDependencies?: unknown } | null;
  const patches = Object.fromEntries(
    Object.entries(config?.patchedDependencies ?? {}).filter(
      (entry): entry is [string, string] => typeof entry[1] === "string",
    ),
  );
  const files = Object.fromEntries(
    Object.values(patches)
      .filter((file) => existsSync(join(repositoryRoot, file)))
      .map((file) => [file, readFileSync(join(repositoryRoot, file), "utf8")]),
  );
  return { patches, files };
}

/**
 * The workspace lockfile's main document: of the documents in `pnpm-lock.yaml` (pnpm writes its own install first),
 * the one whose `importers` name the members; undefined when there is no lockfile.
 */
function lockfileOf(repositoryRoot: string, memberRoots: readonly string[]): unknown {
  const path = join(repositoryRoot, "pnpm-lock.yaml");
  if (!existsSync(path)) return undefined;
  const documents = parseAllDocuments(readFileSync(path, "utf8")).map(
    (document) => document.toJS() as { importers?: Record<string, unknown> } | null,
  );
  return (
    documents.find((document) =>
      memberRoots.every((root) => document?.importers?.[root] !== undefined),
    ) ?? documents.at(-1)
  );
}

/** The package.json at `folder`. */
function manifestOf(folder: string): Manifest {
  return JSON.parse(readFileSync(join(folder, "package.json"), "utf8")) as Manifest;
}

/**
 * Replaces `.stackra/build/<group>/` with a clean export of the given service members.
 *
 * @param repositoryRoot - the absolute repository root (its package.json names `stackra.engine` or `stackra.encore`).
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
  const manifest = manifestOf(repositoryRoot);
  // `stackra.engine` (the runtime folder's name) or `stackra.encore` (what `stackra create` writes).
  const engine = manifest.stackra?.engine ?? manifest.stackra?.encore;
  const members = readRuntimeMembers(repositoryRoot, memberRoots);
  const { patches, files } = patchesOf(repositoryRoot);
  const plan = planBuildFolder(members, {
    memberDependencies: Object.fromEntries(
      members.map((member) => [
        member.root,
        manifestOf(join(repositoryRoot, member.root)).dependencies ?? {},
      ]),
    ),
    patches,
    patchFiles: files,
    engineVersion: typeof engine === "string" ? engine : "",
    group,
    lockfile: lockfileOf(repositoryRoot, memberRoots),
    packageManager:
      typeof manifest.packageManager === "string" ? manifest.packageManager : undefined,
  });
  if (plan.errors.length > 0) return { folder, written: [], errors: plan.errors };

  const root = join(repositoryRoot, folder);
  rmSync(root, { recursive: true, force: true });
  for (const file of plan.files) {
    const path = join(root, file.path);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, file.content);
  }
  // The local tarball packages the lockfile subset names, byte for byte (the install checks their integrity).
  for (const [target, source] of Object.entries(plan.tarballs)) {
    mkdirSync(dirname(join(root, target)), { recursive: true });
    copyFileSync(join(repositoryRoot, source), join(root, target));
  }
  return {
    folder,
    written: plan.files.map((file) => file.path),
    facts: plan.facts,
    droppedPeers: plan.droppedPeers,
    errors: [],
  };
}
