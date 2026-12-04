/**
 * Stackra file contract:
 * Purpose: `probeOwnership(root)`, the file-reading side of the probe routes rule (`probeOwnerOf`): it reads the app's
 *          services in the app's own declared order and the root runway's `probes.service`, then asks the rule
 *          whether the service at `root` owns `GET /healthz` and `GET /readyz`. The declared order is
 *          `pnpm-workspace.yaml`'s `packages` list, entry by entry, each glob's folders in name order, keeping each
 *          folder that `isEncoreMember` accepts (a `defineService` member without an authored `src/main.ts`) and
 *          dropping a repeat; a package, an app or a worker never owns the probes. `generate` sets the member IR's
 *          `probes` from `owns` (the Encore API emitter then writes the two routes) and refuses a full run on `errors`.
 * Boundary: reads only: the repository root's `pnpm-workspace.yaml` and `runway.yaml` (the nearest folder above the
 *           member holding `pnpm-workspace.yaml`, as `encoreApp` and `readRunwayConfig` find it) and each candidate's
 *           package.json and `stackra.config.ts`. Globs are literal segments and `*` (the forms a workspace file
 *           uses); a `!` entry is skipped, not subtracted. With no workspace file above the member the app is the
 *           member alone, which then owns the probes. Runway's own schema checks `probes.service`'s shape at
 *           `stackra validate`; here a value that is not a string counts as unset.
 * Runtime: node
 * Governing contract: ADR 0091 (amendment of 2026-12-05: the probe routes); ADR 0296 (the root runway, `probes`);
 *                     STA-3274.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { basename, join, relative, resolve } from "node:path";

import { parse } from "yaml";

import { folderKey } from "#core/functions/folder-key.function";
import { probeOwnerOf } from "#core/functions/probe-owner-of.function";
import type { GenError } from "#core/types/gen-error.type";
import { isEncoreMember } from "#node/functions/is-encore-member.function";
import { repositoryRootOf } from "#node/functions/repository-root-of.function";

/** The workspace file that declares the app's members, and the root runway beside it (`repositoryRootOf` finds both). */
const WORKSPACE_FILE = "pnpm-workspace.yaml";
const RUNWAY_FILE = "runway.yaml";

/** The parsed YAML document at `file`, or undefined when the file is missing. */
function yamlAt(file: string): unknown {
  return existsSync(file) ? (parse(readFileSync(file, "utf8")) as unknown) : undefined;
}

/** `value[key]` when `value` is a mapping, else undefined. */
function field(value: unknown, key: string): unknown {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)[key]
    : undefined;
}

/**
 * The absolute folders one workspace glob matches under `repository`, each `*` segment's folders in name order (dot
 * folders and `node_modules` skipped).
 */
function foldersOf(repository: string, glob: string): string[] {
  let folders = [repository];
  for (const segment of glob.split("/").filter((part) => part !== "" && part !== ".")) {
    folders = folders.flatMap((folder) => {
      if (segment !== "*") return existsSync(join(folder, segment)) ? [join(folder, segment)] : [];
      if (!existsSync(folder)) return [];
      return (
        readdirSync(folder, { withFileTypes: true })
          .filter(
            (entry) =>
              entry.isDirectory() && !entry.name.startsWith(".") && entry.name !== "node_modules",
          )
          .map((entry) => entry.name)
          // oxlint-disable-next-line unicorn/no-array-sort -- sorts names mapped here, held by nothing else; toSorted is ES2023 and the base lib is ES2022
          .sort((left, right) => (left < right ? -1 : left > right ? 1 : 0))
          .map((name) => join(folder, name))
      );
    });
  }
  return folders;
}

/**
 * The service member keys of the app at `repository`, in the order its workspace file declares them.
 *
 * @param repository - the folder holding `pnpm-workspace.yaml`.
 */
function declaredServices(repository: string): string[] {
  const packages = field(yamlAt(join(repository, WORKSPACE_FILE)), "packages");
  const globs = Array.isArray(packages)
    ? packages.filter((glob): glob is string => typeof glob === "string" && !glob.startsWith("!"))
    : [];
  const seen = new Set<string>();
  const services: string[] = [];
  for (const folder of globs.flatMap((glob) => foldersOf(repository, glob))) {
    if (seen.has(folder)) continue;
    seen.add(folder);
    if (existsSync(join(folder, "package.json")) && isEncoreMember(folder))
      services.push(folderKey(basename(folder)));
  }
  return services;
}

/**
 * Whether the service at `root` owns the app's probe routes, and the refusal of an unknown `probes.service`.
 *
 * @param root - the member root (a service).
 * @example
 * probeOwnership("/repo/services/billing"); // { owner: "stock", owns: false, errors: [] }
 */
export function probeOwnership(root: string): {
  readonly owner?: string;
  readonly owns: boolean;
  readonly errors: readonly GenError[];
} {
  const member = resolve(root);
  const key = folderKey(basename(member));
  const repository = repositoryRootOf(member);
  if (repository === undefined) return { owner: key, owns: true, errors: [] };
  const runway = join(repository, RUNWAY_FILE);
  const named = field(field(yamlAt(runway), "probes"), "service");
  return probeOwnerOf({
    member: key,
    services: declaredServices(repository),
    ...(typeof named === "string" ? { named } : {}),
    runway: relative(member, runway),
  });
}
