/**
 * Stackra file contract:
 * Purpose: `encoreApp`, the Encore app file step of a gen run: for a service, `encore.app` at the member root with an
 *          empty id (`"id": ""`); for every member, the refusal of a stray `encore.app` at the repository root
 *          (`encore_app_stray`); the member's own is generated and gitignored. The id is no longer read from the root
 *          runway: its engine block is removed in 0.34.0, and a deploy to the engine's cloud writes the configured id
 *          into the commit it pushes (`@stackra/runway`'s deploy tree), so gen needs no id and refuses no service for
 *          lacking one. A member inside an existing Encore app (an `encore.app` in a folder between the member and the
 *          repository root, the nearest one) is that app's service instead: it gets no `encore.app`, and its file is
 *          the app's tsconfig.json with every Stackra member's `#` imports (`encoreHostPaths`); `host` names the app
 *          folder. Such a member's runtime dependencies must be declared by the app's package.json too
 *          (`encore_host_dependency_missing`).
 * Boundary: reads only the folders above the member; `generate` writes the file (when its content changes) or reports
 *           the refusals. The repository root is the nearest folder above the member that holds
 *           `pnpm-workspace.yaml`, as `@stackra/runway` finds it. The root runway is not read.
 * Runtime: node
 * Governing contract: ADR 0091 (decision 2 as amended 2026-11-09: encore.app is generated at the member root; amendment of
 *                     2026-11-30: a member of an existing Encore app); ADR 0029 (one Encore app, never outside the
 *                     generated app); ADR 0296 (decision 2: one root runway); STA-1322; STA-2932.
 */
import { existsSync } from "node:fs";
import { dirname, join, relative } from "node:path";

import { emitEncoreApp } from "#core/functions/emit-encore-app.function";
import type { GenError } from "#core/types/gen-error.type";
import type { GeneratedFile } from "#core/types/generated-file.type";
import { encoreHostDependencies } from "#node/functions/encore-host-dependencies.function";
import { encoreHostPaths } from "#node/functions/encore-host-paths.function";

/** The Encore app file name. */
const ENCORE_APP = "encore.app";

/** The id every generated app file carries: empty, since the id is configuration a deploy writes (0.34.0). */
const UNSET_ID = "";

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
        "encore_app_stray",
        relative(root, file),
        `${relative(root, file)} sits outside the member: gen writes the only encore.app, at the service member's root`,
        `delete ${relative(root, file)}: gen writes each service member's own encore.app`,
      ),
    );
  if (host !== undefined) {
    if (!service) return { errors, files: [], host };
    const paths = encoreHostPaths(root, host);
    return {
      errors: [...errors, ...paths.errors, ...encoreHostDependencies(root, host)],
      files: paths.files,
      host,
    };
  }
  if (!service) return { errors, files: [] };
  return { errors, files: [emitEncoreApp(UNSET_ID)] };
}
