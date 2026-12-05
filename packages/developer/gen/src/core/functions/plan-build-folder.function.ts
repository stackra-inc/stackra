/**
 * Stackra file contract:
 * Purpose: `planBuildFolder(members, engineVersion, group)`, the planner of one build folder,
 *          `.stackra/build/<group>/` (loop 1 step 10, STA-3273): the clean export an image is built from. It takes the
 *          runtime folder's plan for the same members (`planRuntimeFolder`, the same engine app, copies and source
 *          maps, computed from the build folder's depth) and drops its package links. In their place it writes a
 *          `package.json` that pins every production package the members declare, exactly, so the image's own install
 *          makes real `node_modules` and the build never copies the workspace's store (the spike's finding). It adds
 *          the build facts (`scanBuildFacts`) as `stackra-build.json` and, when the group has a database, the
 *          migrator (`stackra-migrate.mjs`), its Postgres client pin, and the facts' `migrate` command.
 * Boundary: pure. It refuses, so nothing is written: every refusal of the runtime planner except the two that read an
 *           install (`runtime_package_conflict`, `runtime_engine_package_missing`, which the declared pins replace);
 *           a group name that is not lower-case (`build_group_invalid`); a dependency that is not an exact version
 *           (`build_dependency_inexact`); a project package (`workspace:`), which the folder does not carry yet
 *           (`build_workspace_package`); two members pinning one package at two versions
 *           (`build_dependency_conflict`); an engine package pinned at another version than the engine
 *           (`build_engine_version_mismatch`); and the facts scan's own refusals. Codes name no engine vendor (A48).
 * Runtime: isomorphic
 * Governing contract: ADR 0091 (amendments of 2026-12-05); ADR 0352 (gen is Runway's build step); the 2026-12-04 loop 1
 *                     plan, step 10 and item A2; the spike report's "What step 10 needs".
 */
import { BUILD_FOLDER } from "#core/constants/build-folder.constant";
import { BUILD_MIGRATOR_SOURCE } from "#core/constants/build-migrator-source.constant";
import { planRuntimeFolder } from "#core/functions/plan-runtime-folder.function";
import { scanBuildFacts } from "#core/functions/scan-build-facts.function";
import type { BuildFolderFacts } from "#core/types/build-folder-facts.type";
import type { BuildFolderPlan } from "#core/types/build-folder-plan.type";
import type { BuildMember } from "#core/types/build-member.type";
import type { GenError } from "#core/types/gen-error.type";
import type { GeneratedFile } from "#core/types/generated-file.type";

/** The engine's own package, pinned at the engine version. */
const ENGINE_PACKAGE = "encore.dev";

/** The runtime planner's refusals that read an install; the build folder pins from declarations instead. */
const INSTALL_REFUSALS = new Set(["runtime_package_conflict", "runtime_engine_package_missing"]);

/** An exact version: `x.y.z`, with an optional pre-release. */
const EXACT = /^\d+\.\d+\.\d+(?:-[\w.]+)?$/;

/** A topology group's name. */
const GROUP = /^[a-z][\da-z-]*$/;

/** A refusal about one member's package.json. */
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
 * Plans the build folder of `group`.
 *
 * @param members - every service member the group's image hosts, with its declared production dependencies.
 * @param engineVersion - the exact engine version (`stackra.engine` of the root package.json).
 * @param group - the topology group (`app`); the folder is `.stackra/build/<group>/`.
 * @example
 * planBuildFolder([catalogue, channels], "1.58.10", "app").files.map((file) => file.path);
 * // ["encore.app", "package.json", "services/catalogue/api.ts", …, "stackra-build.json", "stackra-migrate.mjs", …]
 */
export function planBuildFolder(
  members: readonly BuildMember[],
  engineVersion: string,
  group: string,
): BuildFolderPlan {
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
  const runtime = planRuntimeFolder(members, engineVersion, `${BUILD_FOLDER.root}/${group}`);
  errors.push(...runtime.errors.filter((error) => !INSTALL_REFUSALS.has(error.code)));

  // The production packages: the union of the members' declarations, each exact and at one version.
  const pins = new Map<string, { version: string; root: string }>([
    [ENGINE_PACKAGE, { version: engineVersion, root: "package.json" }],
  ]);
  for (const member of members)
    for (const [name, version] of Object.entries(member.dependencies)) {
      const file = `${member.root}/package.json`;
      if (version.startsWith("workspace:")) {
        errors.push(
          refusal(
            "build_workspace_package",
            file,
            name,
            `${member.root} depends on the project package ${name}, which a build folder does not carry yet.`,
            "Keep the code in the member for now; project packages in an image come with the next step.",
          ),
        );
        continue;
      }
      if (!EXACT.test(version)) {
        errors.push(
          refusal(
            "build_dependency_inexact",
            file,
            name,
            `${member.root} declares ${name}@${version}, which is not an exact version.`,
            "Pin the dependency to an exact x.y.z version (or a catalog entry that is one).",
          ),
        );
        continue;
      }
      const seen = pins.get(name);
      if (seen === undefined) pins.set(name, { version, root: member.root });
      else if (seen.version !== version)
        errors.push(
          name === ENGINE_PACKAGE
            ? refusal(
                "build_engine_version_mismatch",
                file,
                name,
                `${member.root} pins the engine package at ${version}, and the engine is ${engineVersion}.`,
                "Pin the engine package at the engine version (stackra.engine in the root package.json).",
              )
            : refusal(
                "build_dependency_conflict",
                file,
                name,
                `${seen.root} pins ${name}@${seen.version} and ${member.root} pins ${name}@${version}.`,
                "Use one version of the package in every member of the group (a catalog entry).",
              ),
        );
    }

  const scanned = scanBuildFacts(runtime.files, group, engineVersion);
  errors.push(...scanned.errors);
  const hasDatabase = scanned.facts.databases.length > 0;
  if (hasDatabase && !pins.has(BUILD_FOLDER.migratorClient.name))
    pins.set(BUILD_FOLDER.migratorClient.name, {
      version: BUILD_FOLDER.migratorClient.version,
      root: BUILD_FOLDER.migrator,
    });
  const facts: BuildFolderFacts = hasDatabase
    ? { ...scanned.facts, migrate: ["node", BUILD_FOLDER.migrator] }
    : scanned.facts;

  const dependencies = Object.fromEntries(
    [...pins.entries()]
      .map(([name, { version }]) => [name, version] as const)
      .toSorted(([a], [b]) => byText(a, b)),
  );
  const packageJson = {
    name: `stackra-build-${group}`,
    private: true,
    type: "module",
    description:
      "Generated by stackra gen (the build folder). Do not edit; the next export rewrites it.",
    dependencies,
  };
  const files: GeneratedFile[] = [
    ...runtime.files.filter((file) => file.path !== "package.json"),
    { path: "package.json", content: `${JSON.stringify(packageJson, null, 2)}\n` },
    { path: BUILD_FOLDER.facts, content: `${JSON.stringify(facts, null, 2)}\n` },
    ...(hasDatabase ? [{ path: BUILD_FOLDER.migrator, content: BUILD_MIGRATOR_SOURCE }] : []),
  ];
  return {
    files: files.toSorted((a, b) => byText(a.path, b.path)),
    facts,
    errors,
  };
}
