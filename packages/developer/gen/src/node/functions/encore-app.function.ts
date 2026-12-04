/**
 * Stackra file contract:
 * Purpose: `encoreApp`, the Encore app file step of a gen run: for a service, `encore.app` at the member root with an
 *          empty id, so the runtime runs locally with no hosted link and keeps its own local identity in the app's
 *          gitignored `.encore/` folder, which gen never touches (self-hosting first, plan items V13 and V2); for every
 *          member, the refusal of a stray `encore.app` at the repository root (`service_app_stray`); the member's own
 *          is generated and gitignored. The runway block `providers.encore` is removed in 0.34.0 (owner ruling
 *          2026-12-04, "hard remove now"): gen never reads a value from it, and a service whose root runway still
 *          carries it (empty or filled) is refused as `runway_engine_block_removed` (`RUNWAY_ENGINE_BLOCK_REMOVED`),
 *          writing nothing. A member inside an existing Encore app (an
 *          `encore.app` in a folder between the member and the repository root, the nearest one) is that app's
 *          service instead: it gets no `encore.app` and needs no runway id, and its file is the app's tsconfig.json
 *          with every Stackra member's `#` imports (`encoreHostPaths`); `host` names the app folder. Such a member's
 *          runtime dependencies must be declared by the app's package.json too (`encore_host_dependency_missing`).
 * Boundary: reads only; `generate` writes the file (when its content changes) or reports the refusals.
 *           Their codes and text never name the runtime's vendor (plan item A48): the stray refusal was
 *           `encore_app_stray` before 0.34.0, and the missing-id refusal (`encore_app_missing`) is gone with the key;
 *           nothing in core matches either code. Only the file name and the user's own runway key are quoted, since
 *           the person must find them. The repository
 *           root is the nearest folder above the member that holds `pnpm-workspace.yaml`, as `@stackra/runway` finds
 *           it. The root runway is read by a small block-YAML lookup, not by `readRunway`, since gen does not depend on
 *           `@stackra/runway`; the root runway is block style (`checkYamlFlowMaps`), which the lookup relies on.
 * Runtime: node
 * Governing contract: ADR 0091 (decision 2 as amended 2026-11-09: encore.app is generated at the member root; amendment of
 *                     2026-11-30: a member of an existing Encore app); ADR 0029 (one Encore app, never outside the
 *                     generated app); ADR 0296 (decision 2: one root runway); STA-1322; STA-2932; plan item A48
 *                     (2026-12-04 amendment, step B); plan item V13 with the owner's ruling of 2026-12-04 (the
 *                     runway's engine block is removed in 0.34.0, no grace period).
 */
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";

import { RUNWAY_ENGINE_BLOCK_REMOVED } from "#core/constants/runway-engine-block-removed.constant";
import { emitEncoreApp } from "#core/functions/emit-encore-app.function";
import type { GenError } from "#core/types/gen-error.type";
import type { GeneratedFile } from "#core/types/generated-file.type";
import { encoreHostDependencies } from "#node/functions/encore-host-dependencies.function";
import { encoreHostPaths } from "#node/functions/encore-host-paths.function";

/** The Encore app file name, and the removed runway block whose presence is refused (its values are never read). */
const ENCORE_APP = "encore.app";
const REMOVED_BLOCK = ["providers", "encore"] as const;

/** One whole-file refusal, its file relative to the member root. */
const refusal = (code: string, file: string, message: string, fix: string): GenError => ({
  code,
  file,
  line: 0,
  column: 0,
  subject: file,
  message,
  fix,
});

/** The repository root above `root` (the nearest folder with `pnpm-workspace.yaml`), or undefined. */
function repositoryRootOf(root: string): string | undefined {
  for (let directory = root; ; directory = dirname(directory)) {
    if (existsSync(join(directory, "pnpm-workspace.yaml"))) return directory;
    if (dirname(directory) === directory) return undefined;
  }
}

/** A YAML scalar without its quotes. */
const unquote = (value: string): string => value.replace(/^(["'])(.*)\1$/, "$2");

/**
 * Whether the key at `path` is in a block-style YAML document (with a value on its line or a nested block below it).
 * shortcut: block style only (no flow maps or anchors on the path); switch to `readRunway` from `@stackra/runway`
 * once gen depends on it (an integration-batch lockfile change).
 */
function yamlHas(source: string, path: readonly string[]): boolean {
  let depth = 0;
  let parent = -1;
  let child: number | undefined;
  for (const raw of source.split(/\r?\n/)) {
    const line = /^( *)("[^"]*"|'[^']*'|[^\s"'#:][^:#]*?):(?:\s+(.*?))?\s*$/.exec(
      raw.replace(/(^|\s)#.*$/, ""),
    );
    if (line === null) continue;
    const [, spaces = "", key = ""] = line;
    const indent = spaces.length;
    if (indent <= parent) return false;
    child ??= indent;
    if (indent !== child || unquote(key) !== path[depth]) continue;
    if (depth === path.length - 1) return true;
    depth += 1;
    parent = indent;
    child = undefined;
  }
  return false;
}

/** The nearest folder above `root` and below `repository` that holds an `encore.app`: the existing app, or undefined. */
function hostOf(root: string, repository: string | undefined): string | undefined {
  if (repository === undefined || repository === root) return undefined;
  for (let directory = dirname(root); directory !== repository; directory = dirname(directory)) {
    if (existsSync(join(directory, ENCORE_APP))) return directory;
    if (dirname(directory) === directory) return undefined;
  }
  return undefined;
}

/**
 * The Encore app file of the member at `root` and the refusals around it.
 *
 * @param root - the member root.
 * @param service - whether the member is a service in a full run, the only case that writes the app file.
 * @example
 * encoreApp("services/sales", true).files[0]?.path; // "encore.app"
 * encoreApp("services/academy/sales", true).host; // "/repo/services", when services/encore.app exists
 */
export function encoreApp(
  root: string,
  service: boolean,
): { readonly errors: GenError[]; readonly files: GeneratedFile[]; readonly host?: string } {
  const repository = repositoryRootOf(root);
  const host = hostOf(root, repository);
  const errors = (repository === undefined || repository === root ? [] : [repository])
    .map((folder) => join(folder, ENCORE_APP))
    .filter((file) => existsSync(file))
    .map((file) =>
      refusal(
        "service_app_stray",
        relative(root, file),
        `${relative(root, file)} sits outside the member: gen writes the service runtime's only app file, at the service member's root`,
        `delete ${relative(root, file)}: gen writes the service runtime's app file itself`,
      ),
    );
  if (!service) return host === undefined ? { errors, files: [] } : { errors, files: [], host };
  // The removed block, empty or filled, is refused for every service, an existing app's member included: nothing of
  // it is read, so it can only mislead (owner, 2026-12-04). The runway is read as text: gen does not parse it.
  const runway = repository === undefined ? undefined : join(repository, "runway.yaml");
  if (
    runway !== undefined &&
    existsSync(runway) &&
    yamlHas(readFileSync(runway, "utf8"), REMOVED_BLOCK)
  ) {
    errors.push(
      refusal(
        RUNWAY_ENGINE_BLOCK_REMOVED.code,
        relative(root, runway),
        RUNWAY_ENGINE_BLOCK_REMOVED.message,
        RUNWAY_ENGINE_BLOCK_REMOVED.fix,
      ),
    );
    return host === undefined ? { errors, files: [] } : { errors, files: [], host };
  }
  if (host !== undefined) {
    const paths = encoreHostPaths(root, host);
    return {
      errors: [...errors, ...paths.errors, ...encoreHostDependencies(root, host)],
      files: paths.files,
      host,
    };
  }
  // An empty id: the runtime's local-only mode (no login, no hosted app). Its local identity is the random id it keeps
  // in the app's gitignored `.encore/` folder, which gen never touches, so the dev database survives every run (V2).
  return { errors, files: [emitEncoreApp("")] };
}
