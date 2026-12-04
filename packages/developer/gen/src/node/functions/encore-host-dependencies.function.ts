/**
 * Stackra file contract:
 * Purpose: `encoreHostDependencies(root, host)`, the refusal `host_app_dependency_missing` for a member of an
 *          existing Encore app whose runtime dependencies the app's own package.json does not declare. Encore bundles
 *          the whole app from its folder and leaves every installed package external, so at run time Node resolves
 *          `@stackra/app` and the rest from the app folder, never from the member's `node_modules`: a dependency only
 *          the member declares builds, then fails at start (`ERR_MODULE_NOT_FOUND`).
 * Boundary: reads the two package.json files only; never writes the host's (an install has to follow, which gen does
 *           not run). Compares names, not versions: the fix copies the member's specifier. An app without a
 *           package.json is refused the same way, since Encore needs `encore.dev` there too.
 * Runtime: node
 * Governing contract: ADR 0091 (amendment of 2026-11-30: a member of an existing Encore app); STA-2932.
 */
import { existsSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";

import type { GenError } from "#core/types/gen-error.type";

/** The `dependencies` of the package.json at `path`, or undefined when there is none. */
function dependenciesOf(path: string): Readonly<Record<string, string>> | undefined {
  if (!existsSync(path)) return undefined;
  const { dependencies } = JSON.parse(readFileSync(path, "utf8")) as {
    readonly dependencies?: Readonly<Record<string, string>>;
  };
  return dependencies ?? {};
}

/**
 * The refusal for the member's runtime dependencies the Encore app at `host` does not declare, or none.
 *
 * @param root - the member root.
 * @param host - the folder holding the app's `encore.app`, above `root`.
 * @example
 * encoreHostDependencies("/repo/services/sales", "/repo/services"); // [] when services/package.json declares them
 */
export function encoreHostDependencies(root: string, host: string): GenError[] {
  const own = dependenciesOf(join(root, "package.json")) ?? {};
  const declared = dependenciesOf(join(host, "package.json"));
  const missing = Object.keys(own)
    .filter((name) => declared?.[name] === undefined)
    // oxlint-disable-next-line unicorn/no-array-sort -- sorts an array built here, which nothing else holds; toSorted is ES2023 and the base lib is ES2022
    .sort();
  if (missing.length === 0) return [];
  const file = relative(root, join(host, "package.json")).split(sep).join("/");
  return [
    {
      code: "host_app_dependency_missing",
      file,
      line: 0,
      column: 0,
      subject: missing.join(", "),
      message: `${file} does not declare ${missing.length} runtime dependenc${missing.length === 1 ? "y" : "ies"} of this member (${missing.join(", ")}); the service runtime runs the app from its folder, so the service would fail to start`,
      fix: `add to \`dependencies\` in ${file}: ${missing.map((name) => `"${name}": "${own[name]}"`).join(", ")}, then install`,
    },
  ];
}
