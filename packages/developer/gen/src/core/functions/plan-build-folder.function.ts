/**
 * Stackra file contract:
 * Purpose: `planBuildFolder(members, options)`, the planner of one build folder, `.stackra/build/<group>/` (loop 1
 *          step 10, STA-3273): the clean export an image is built from. It takes the runtime folder's plan for the same
 *          members (`planRuntimeFolder`: the same engine app, copies and source maps, computed from the build folder's
 *          depth) and drops its package links. In their place it writes:
 *          - `pnpm-lock.yaml`, a subset of the workspace lockfile (`planBuildLockfile`) covering every transitive
 *            production package with its integrity hash, so the image's install runs with `--frozen-lockfile` and
 *            never resolves a package afresh (review H3);
 *          - a `package.json` naming each direct production dependency at its locked version;
 *          - the build facts (`scanBuildFacts`) as `stackra-build.json`, with the package manager the install runs;
 *          - with a database, the migrator (`stackra-migrate.mjs`), its Postgres client (taken from the lockfile) and
 *            the facts' `migrate` command.
 * Boundary: pure. It refuses, so nothing is written: every refusal of the runtime planner except the two that read an
 *           install (`runtime_package_conflict`, `runtime_engine_package_missing`, which the lockfile replaces); every
 *           refusal of `planBuildLockfile`; a group name that is not lower-case (`build_group_invalid`); an engine
 *           package missing from the lock or locked at another version than the engine
 *           (`build_engine_version_mismatch`); a package manager that is not an exact `pnpm@x.y.z`
 *           (`build_package_manager_invalid`); and the facts scan's own refusals. Codes name no engine vendor (A48).
 * Runtime: isomorphic
 * Governing contract: ADR 0091 (amendments of 2026-12-05); ADR 0352 (gen is Runway's build step); the 2026-12-04 loop 1
 *                     plan, step 10 and item A2; the spike report's "What step 10 needs".
 */
import { stringify } from "yaml";

import { BUILD_FOLDER } from "#core/constants/build-folder.constant";
import { BUILD_MIGRATOR_SOURCE } from "#core/constants/build-migrator-source.constant";
import { planBuildLockfile } from "#core/functions/plan-build-lockfile.function";
import { planRuntimeFolder } from "#core/functions/plan-runtime-folder.function";
import { scanBuildFacts } from "#core/functions/scan-build-facts.function";
import type { BuildFolderFacts } from "#core/types/build-folder-facts.type";
import type { BuildFolderPlan } from "#core/types/build-folder-plan.type";
import type { GenError } from "#core/types/gen-error.type";
import type { GeneratedFile } from "#core/types/generated-file.type";
import type { RuntimeMember } from "#core/types/runtime-member.type";

/** The engine's own package, locked at the engine version. */
const ENGINE_PACKAGE = "encore.dev";

/** The runtime planner's refusals that read an install; the lockfile replaces them. */
const INSTALL_REFUSALS = new Set(["runtime_package_conflict", "runtime_engine_package_missing"]);

/** A topology group's name. */
const GROUP = /^[a-z][\da-z-]*$/;

/** An exact pnpm version, as `packageManager` writes it. */
const PNPM = /^pnpm@\d+\.\d+\.\d+$/;

/** A refusal about the build folder. */
function refusal(
  code: string,
  file: string,
  subject: string,
  message: string,
  fix: string,
): GenError {
  return { code, file, line: 0, column: 0, subject, message, fix };
}

/** Text order, for stable output. */
function byText(a: string, b: string): number {
  if (a === b) return 0;
  return a < b ? -1 : 1;
}

/**
 * Plans the build folder of `options.group`.
 *
 * @param members - every service member the group's image hosts.
 * @param options - the exact engine version, the group, the workspace lockfile's main document (parsed) and the root
 *                  package.json's `packageManager`.
 * @example
 * planBuildFolder([catalogue, channels], { engineVersion: "1.58.10", group: "app", lockfile, packageManager: "pnpm@12.16.1" })
 *   .files.map((file) => file.path);
 * // ["encore.app", "package.json", "pnpm-lock.yaml", "services/catalogue/api.ts", …, "stackra-build.json", …]
 */
export function planBuildFolder(
  members: readonly RuntimeMember[],
  options: {
    readonly engineVersion: string;
    readonly group: string;
    readonly lockfile: unknown;
    readonly packageManager: string | undefined;
  },
): BuildFolderPlan {
  const { engineVersion, group } = options;
  const errors: GenError[] = [];
  if (!GROUP.test(group))
    errors.push(
      refusal(
        "build_group_invalid",
        "runway.yaml",
        group,
        `The topology group "${group}" is not a lower-case name.`,
        "Name the group with a-z, 0-9 and '-', starting with a letter.",
      ),
    );
  const packageManager = options.packageManager ?? "";
  if (!PNPM.test(packageManager))
    errors.push(
      refusal(
        "build_package_manager_invalid",
        "package.json",
        packageManager || "packageManager",
        `The root package.json's packageManager "${packageManager}" is not an exact pnpm@x.y.z.`,
        "Set packageManager to the exact pnpm version the workspace lockfile was written with.",
      ),
    );
  const runtime = planRuntimeFolder(members, engineVersion, `${BUILD_FOLDER.root}/${group}`);
  errors.push(...runtime.errors.filter((error) => !INSTALL_REFUSALS.has(error.code)));

  const scanned = scanBuildFacts(runtime.files, group, engineVersion);
  errors.push(...scanned.errors);
  const hasDatabase = scanned.facts.databases.length > 0;
  const lock = planBuildLockfile(
    options.lockfile,
    members.map((member) => member.root),
    hasDatabase ? [BUILD_FOLDER.migratorClient.name] : [],
  );
  errors.push(...lock.errors);
  const engine = lock.dependencies[ENGINE_PACKAGE];
  if (lock.errors.length === 0 && engine !== engineVersion)
    errors.push(
      refusal(
        "build_engine_version_mismatch",
        "pnpm-lock.yaml",
        ENGINE_PACKAGE,
        `The workspace locks the engine package at ${engine ?? "no version"}, and the engine is ${engineVersion}.`,
        "Depend on the engine package at the engine version (stackra.engine in the root package.json), then install.",
      ),
    );

  const facts: BuildFolderFacts = {
    ...scanned.facts,
    packageManager,
    ...(hasDatabase ? { migrate: ["node", BUILD_FOLDER.migrator] } : {}),
  };
  const packageJson = {
    name: `stackra-build-${group}`,
    private: true,
    type: "module",
    description:
      "Generated by stackra gen (the build folder). Do not edit; the next export rewrites it.",
    dependencies: lock.dependencies,
  };
  const files: GeneratedFile[] = [
    ...runtime.files.filter((file) => file.path !== "package.json"),
    { path: "package.json", content: `${JSON.stringify(packageJson, null, 2)}\n` },
    ...(lock.document === undefined
      ? []
      : [{ path: "pnpm-lock.yaml", content: stringify(lock.document, { lineWidth: 0 }) }]),
    { path: BUILD_FOLDER.facts, content: `${JSON.stringify(facts, null, 2)}\n` },
    ...(hasDatabase ? [{ path: BUILD_FOLDER.migrator, content: BUILD_MIGRATOR_SOURCE }] : []),
  ];
  return {
    files: files.toSorted((a, b) => byText(a.path, b.path)),
    facts,
    errors,
  };
}
