/**
 * Stackra file contract:
 * Purpose: `runwayView(repository, options)`, the data of `stackra runway show` (plan item A42, recommendation 3, and
 *          A55 option 4): the root `runway.yaml`, or with `member` one member's, as written, or with `resolved` as
 *          Runway resolves it: for the root, the built-in defaults, the hosting preset and the file, plus the defaults
 *          the schema itself fills (`providers.aws.account`, …); for a member, the root's resolved defaults for its
 *          kind and its services destination under the member's own file. Every value carries its source.
 * Boundary: reads the root and at most one member runway file; checks each with `parseRunway`, so it never shows a
 *           configuration Runway would refuse; writes nothing, reaches no network, reads no secret store and no
 *           manifest. Runway files hold secret NAMES only, so no value shown is a secret. A root that still holds the
 *           engine block removed in 0.34.0 is refused by `parseRunway`, so no view ever shows one.
 * Runtime: node
 * Governing contract: ADR 0296; ADR 0173 (names only); plan A42, A55; loop 1 step 10 reads the same resolution.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { parse } from "yaml";

import { RunwayKind } from "#core/enums/runway-kind.enum";
import { RunwayValueSource } from "#core/enums/runway-value-source.enum";
import { RunwayInvalidError } from "#core/errors/runway-invalid.error";
import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import { compareWithDefaults } from "#core/functions/compare-with-defaults.function";
import { mergeRunwayLayers } from "#core/functions/merge-runway-layers.function";
import { parseRunway } from "#core/functions/parse-runway.function";
import { resolveMemberRunway } from "#core/functions/resolve-member-runway.function";
import { resolveRootRunway } from "#core/functions/resolve-root-runway.function";
import type { ResolvedEntry } from "#core/types/resolved-entry.type";
import type { ResolvedRunway } from "#core/types/resolved-runway.type";
import type { RunwayView } from "#node/types/runway-view.type";

/** The member roots a member runway sits under (ADR 0296; `workers/` per ADR 0284). */
const MEMBER_ROOTS = ["apps", "services", "workers"] as const;

/** A plain object as YAML parses a mapping. */
function isMapping(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** The YAML document at `file` under `repository`; a missing file or bad YAML is an error naming it. */
function readYaml(repository: string, file: string): unknown {
  if (!existsSync(join(repository, file)))
    throw new RunwayUnresolvedError(`No ${file} in ${repository}: run this inside a Stackra app`);
  try {
    return parse(readFileSync(join(repository, file), "utf8"));
  } catch (error) {
    throw new RunwayInvalidError(file, [
      { path: "", message: `Not readable as YAML: ${(error as Error).message}` },
    ]);
  }
}

/**
 * `merged` with every leaf the schema check added (a zod `.default()`, such as `providers.aws.account: false`) put
 * back in its place and marked built-in: the loaders hand readers the checked value, so the view shows it too.
 */
function withSchemaDefaults(
  merged: unknown,
  checked: unknown,
  path: readonly string[],
  added: ResolvedEntry[],
): unknown {
  if (!isMapping(checked)) return merged;
  if (!isMapping(merged)) {
    if (merged === undefined)
      added.push({ path, value: checked, source: RunwayValueSource.BuiltIn });
    return merged === undefined ? checked : merged;
  }
  const out: Record<string, unknown> = { ...merged };
  for (const [key, value] of Object.entries(checked)) {
    if (key in merged) out[key] = withSchemaDefaults(merged[key], value, [...path, key], added);
    else if (value !== undefined) {
      out[key] = value;
      added.push({ path: [...path, key], value, source: RunwayValueSource.BuiltIn });
    }
  }
  return out;
}

/** A member folder's own name: letters, digits, dots, dashes and underscores, never `.` or `..`. */
const MEMBER_NAME = /^(?!\.{1,2}$)[\w.-]+$/;

/**
 * The member folder `name` names: `services/orders`, or a bare `orders` found under exactly one member root. Only a
 * folder directly under a member root is looked at, so `--member` never reads a file outside the repository.
 */
function memberFolder(repository: string, name: string): string {
  const [first, second, ...rest] = name.split("/");
  const valid =
    second === undefined
      ? MEMBER_NAME.test(name)
      : rest.length === 0 &&
        (MEMBER_ROOTS as readonly string[]).includes(first ?? "") &&
        MEMBER_NAME.test(second);
  if (!valid)
    throw new RunwayUnresolvedError(
      `${name} is not a member: name a folder under ${MEMBER_ROOTS.join(", ")} (services/orders) or its bare name`,
    );
  const candidates = name.includes("/") ? [name] : MEMBER_ROOTS.map((root) => `${root}/${name}`);
  const found = candidates.filter((folder) => existsSync(join(repository, folder, "runway.yaml")));
  if (found.length === 1 && found[0] !== undefined) return found[0];
  throw new RunwayUnresolvedError(
    found.length === 0
      ? `No member runway for ${name}: looked for ${candidates.map((folder) => `${folder}/runway.yaml`).join(", ")}`
      : `${name} names more than one member (${found.join(", ")}): pass the folder, such as ${found[0]}`,
  );
}

/**
 * One runway file as `stackra runway show` prints it.
 *
 * @param repository - the repository root (the folder holding the root `runway.yaml`).
 * @param options - `resolved` applies Runway's layers; `member` shows that member (a folder or a bare name); `diff`
 *                  adds the root file compared with Runway's defaults (root only).
 * @throws RunwayInvalidError when a file is not YAML or breaks its schema once resolved.
 * @throws RunwayUnresolvedError when `member` names no member runway, or more than one, or comes with `diff`.
 * @example
 * runwayView("/work/shop", { resolved: true }).entries.find(({ path }) => path.join(".") === "hosting");
 * // { path: ["hosting"], value: "compose", source: "built-in" }
 */
export function runwayView(
  repository: string,
  options: { readonly resolved: boolean; readonly member?: string; readonly diff?: boolean },
): RunwayView {
  if (options.diff === true && options.member !== undefined)
    throw new RunwayUnresolvedError(
      "--diff compares the root runway.yaml with Runway's defaults; a member file has none: drop --member",
    );
  const rootDocument = readYaml(repository, "runway.yaml");
  const layered = resolveRootRunway(rootDocument);
  // The layers are applied even for the plain view, so the check is the one every reader's loader makes.
  const checked = parseRunway(RunwayKind.Root, layered.value, "runway.yaml");
  const added: ResolvedEntry[] = [];
  const value = withSchemaDefaults(layered.value, checked, [], added);
  const root: ResolvedRunway = {
    value,
    hosting: layered.hosting,
    entries: [...layered.entries, ...added],
  };
  if (options.member === undefined) {
    const view: RunwayView = options.resolved
      ? {
          file: "runway.yaml",
          resolved: true,
          hosting: root.hosting,
          value: root.value,
          entries: root.entries,
        }
      : asWritten("runway.yaml", rootDocument, RunwayValueSource.Root);
    return options.diff === true ? { ...view, diff: compareWithDefaults(rootDocument) } : view;
  }
  const folder = memberFolder(repository, options.member);
  const file = `${folder}/runway.yaml`;
  const kind = folder.startsWith("services/") ? RunwayKind.Service : RunwayKind.App;
  const memberDocument = readYaml(repository, file);
  parseRunway(kind, memberDocument, file);
  if (!options.resolved) return asWritten(file, memberDocument, RunwayValueSource.Member);
  const member = resolveMemberRunway(root, memberDocument, kind);
  return {
    file,
    resolved: true,
    hosting: root.hosting,
    value: member.value,
    entries: member.entries,
  };
}

/** A file shown as written: one layer, every value from it. */
function asWritten(file: string, document: unknown, source: RunwayValueSource): RunwayView {
  const { value, entries } = mergeRunwayLayers([{ value: document, source }]);
  return { file, resolved: false, value, entries };
}
