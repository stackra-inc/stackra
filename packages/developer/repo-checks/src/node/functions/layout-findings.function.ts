/**
 * Stackra file contract:
 * Purpose: `layoutFindings(context)`, the layout phase of `stackra validate --repository`: reads the template from
 *          `.agents/agents.yaml`'s `template` (STA-2941), else holds the repository to `DEFAULT_LAYOUT_TEMPLATE` (an
 *          app `stackra create` wrote has no `agents.yaml`), the member folders from pnpm-workspace.yaml and the
 *          declared differences from package.json `stackra.layout.allow`, `stackra.layout.banned` and
 *          `stackra.layout.required` (a list of root entries; anything that is not a string is ignored), then runs
 *          `checkRepositoryLayout`; and the root `.gitmodules` against package.json `stackra.layout.submodules`
 *          through `checkSubmodules` (STA-2918).
 * Boundary: reads those files; returns findings and never prints. It never reads Flow's config file: Flow is retired,
 *           and its preset no longer picks the template (A61).
 * Runtime: node
 * Governing contract: ADR 0526 (decision 4); ADR 0528 (decision 2); STA-2941; the owner's ruling of 2026-12-04 that
 *                     Flow and the spec gate are retired (loop 1 amendment, items A19 and A61).
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { parse } from "yaml";

import { DEFAULT_LAYOUT_TEMPLATE } from "#node/constants/default-layout-template.constant";
import { checkRepositoryLayout } from "#node/functions/check-repository-layout.function";
import { checkSubmodules } from "#node/functions/check-submodules.function";
import type { RawFinding } from "#node/types/raw-finding.type";
import type { RepoContext } from "#node/types/repo-context.type";

/** A YAML file's mapping, or an empty object when it is missing or not a mapping. */
const readYaml = (path: string): Record<string, unknown> => {
  const value: unknown = existsSync(path) ? parse(readFileSync(path, "utf8")) : undefined;
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
};

/** A JSON file's value, or an empty object when it is missing. */
const readJson = (path: string): Record<string, unknown> =>
  existsSync(path) ? (JSON.parse(readFileSync(path, "utf8")) as Record<string, unknown>) : {};

/**
 * The layout findings of the repository.
 *
 * @param context - the root and its file list.
 * @example
 * layoutFindings(readRepoContext(root));
 */
export function layoutFindings(context: RepoContext): RawFinding[] {
  const { root, files } = context;
  const agents = readYaml(join(root, ".agents/agents.yaml"));
  const manifest = readJson(join(root, "package.json"));
  const workspace = join(root, "pnpm-workspace.yaml");
  const globs = existsSync(workspace)
    ? ((parse(readFileSync(workspace, "utf8")) as { packages?: string[] } | null)?.packages ?? [])
    : [];
  const stackra = (manifest["stackra"] ?? {}) as {
    layout?: {
      allow?: Record<string, string>;
      banned?: string[];
      required?: string[];
      submodules?: Record<string, string>;
    };
  };
  const gitmodules = join(root, ".gitmodules");
  return [
    ...checkRepositoryLayout({
      entries: [...new Set(files.map((file) => file.split("/")[0] ?? file))],
      paths: files,
      // A repository names its template in `.agents/agents.yaml`; one that names none is a Stackra app.
      preset: typeof agents["template"] === "string" ? agents["template"] : DEFAULT_LAYOUT_TEMPLATE,
      members: globs.map((glob) => glob.split("/")[0] ?? glob).filter((name) => name !== "apps"),
      allow: stackra.layout?.allow ?? {},
      banned: stackra.layout?.banned ?? [],
      required: Array.isArray(stackra.layout?.required)
        ? stackra.layout.required.filter((name) => typeof name === "string")
        : [],
      toolsReadme: files.includes("tools/README.md"),
    }),
    ...checkSubmodules(
      existsSync(gitmodules) ? readFileSync(gitmodules, "utf8") : undefined,
      stackra.layout?.submodules ?? {},
    ),
  ].map((text) => ({ rule: "layout", dir: "", text }));
}
