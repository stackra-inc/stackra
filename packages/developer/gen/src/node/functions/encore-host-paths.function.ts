/**
 * Stackra file contract:
 * Purpose: `encoreHostPaths(root, host)`, the tsconfig.json of the existing Encore app at `host` as gen writes it for
 *          the member at `root`: its `compilerOptions.paths` block (`emitEncoreHostPaths`) holds the package.json
 *          `imports` of every Stackra service member of the app (`encoreHostMembers`), each target made relative to
 *          the app, so Encore's parser resolves the members' `#` imports (it follows the app's root tsconfig `paths`
 *          only, never a package.json `imports` map). Each key lists the members in path order, so the result is the
 *          same whichever member runs gen.
 * Boundary: reads only; `generate` writes the file and `--check` compares it. Refuses as `host_app_tsconfig` an app
 *           without a tsconfig.json, one with no `compilerOptions` object, or one whose `baseUrl` is not the app
 *           folder (the targets are relative to it). A condition object in `imports` takes its `node`, `import` or
 *           `default` target, the first that is a string. The parser resolves a key to the first member that has the
 *           file; at run time each member's own `imports` apply, so this only matters for what the parser reads.
 * Runtime: node
 * Governing contract: ADR 0091 (amendment of 2026-11-30: a member of an existing Encore app); STA-2932.
 */
import { existsSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";

import { emitEncoreHostPaths } from "#core/functions/emit-encore-host-paths.function";
import type { GenError } from "#core/types/gen-error.type";
import type { GeneratedFile } from "#core/types/generated-file.type";
import { encoreHostMembers } from "#node/functions/encore-host-members.function";

/** The conditions an `imports` condition object is read by, in order. */
const CONDITIONS = ["node", "import", "default"] as const;

/** The string targets of one `imports` value. */
function targetsOf(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (Array.isArray(value)) return value.flatMap((item) => targetsOf(item));
  if (typeof value === "object" && value !== null) {
    const record = value as Record<string, unknown>;
    const picked = CONDITIONS.map((condition) => record[condition]).find(
      (target) => typeof target === "string",
    );
    return typeof picked === "string" ? [picked] : [];
  }
  return [];
}

/** The `#` paths of every member, each target relative to `host` and `./`-prefixed, keys sorted. */
function hostPaths(host: string, members: readonly string[]): Record<string, string[]> {
  const paths = new Map<string, string[]>();
  for (const member of members) {
    const { imports } = JSON.parse(readFileSync(join(member, "package.json"), "utf8")) as {
      readonly imports?: Readonly<Record<string, unknown>>;
    };
    const folder = relative(host, member).split(sep).join("/");
    for (const [key, value] of Object.entries(imports ?? {})) {
      if (!key.startsWith("#")) continue;
      const targets = targetsOf(value)
        .filter((target) => target.startsWith("./"))
        .map((target) => `./${folder}/${target.slice(2)}`);
      if (targets.length > 0) paths.set(key, [...(paths.get(key) ?? []), ...targets]);
    }
  }
  return Object.fromEntries(
    // oxlint-disable-next-line unicorn/no-array-sort -- sorts an array built here, which nothing else holds; toSorted is ES2023 and the base lib is ES2022
    [...paths.entries()].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)),
  );
}

/** One whole-file refusal of the host tsconfig. */
const refusal = (file: string, message: string, fix: string): GenError => ({
  code: "host_app_tsconfig",
  file,
  line: 0,
  column: 0,
  subject: file,
  message,
  fix,
});

/**
 * The host app's tsconfig.json with every Stackra member's `#` imports, for the member at `root`.
 *
 * @param root - the member root.
 * @param host - the folder holding the app's `encore.app`, above `root`.
 * @example
 * encoreHostPaths("/repo/services/sales", "/repo/services").files[0]?.path; // "../tsconfig.json"
 */
export function encoreHostPaths(
  root: string,
  host: string,
): { readonly errors: GenError[]; readonly files: GeneratedFile[] } {
  const path = join(host, "tsconfig.json");
  const file = relative(root, path).split(sep).join("/");
  if (!existsSync(path))
    return {
      errors: [
        refusal(
          file,
          `the existing app at ${relative(root, host) || "."} has no tsconfig.json, and the service runtime's parser resolves the members' \`#\` imports only through its paths`,
          `add ${file} with a \`compilerOptions\` object; gen writes its \`paths\` block`,
        ),
      ],
      files: [],
    };
  const current = readFileSync(path, "utf8");
  const baseUrl = /"baseUrl"\s*:\s*"([^"]*)"/.exec(current)?.[1];
  if (baseUrl !== undefined && baseUrl !== "." && baseUrl !== "./")
    return {
      errors: [
        refusal(
          file,
          `${file} sets \`baseUrl\` to "${baseUrl}", but gen writes the members' \`#\` paths relative to the app folder`,
          `remove \`baseUrl\` from ${file} (paths resolve from the file's folder) or set it to "."`,
        ),
      ],
      files: [],
    };
  const content = emitEncoreHostPaths(current, hostPaths(host, encoreHostMembers(host)));
  if (content === undefined)
    return {
      errors: [
        refusal(
          file,
          `${file} has no \`compilerOptions\` object, so gen has nowhere to write the members' \`#\` paths`,
          `add \`"compilerOptions": {}\` to ${file}`,
        ),
      ],
      files: [],
    };
  return { errors: [], files: [{ path: file, content }] };
}
