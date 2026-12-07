/**
 * Stackra file contract:
 * Purpose: `ensureWorkspaceGlob(workspace, member, glob)`, a `pnpm-workspace.yaml` text whose `packages` list covers a
 *          new member: unchanged when a glob there already matches the member's folder, else the text with `glob`
 *          added to the list. An app made by `stackra create` lists only `packages/*\/*` and `services/*` (no starter
 *          profile has an `apps/` folder, ADR 0515 decision 1), so the first `stackra new app:*` there has to add
 *          `apps/*`, or the new member is not part of the workspace and `pnpm install` skips it (STA-3470).
 * Boundary: pure; takes and returns text, writes nothing. A block-style list gets the glob as one more item, in the
 *           list's own indentation, after its last item, so the comments and the order around it stay byte for byte
 *           (the file is authored and commented). A flow-style or missing list is rewritten through the YAML document
 *           model, which keeps the comments but may reflow that one key. A `!` glob that excludes the member is
 *           refused, never edited.
 * Runtime: node
 * Governing contract: ADR 0013 (the workspace file); ADR 0126 (scaffold templates); ADR 0515 (a created app is a
 *                     product repository; an app member is added later, by the developer); STA-3470.
 */
import { parse, parseDocument } from "yaml";

import type { WorkspaceGlobResult } from "#node/scaffold/types/workspace-glob-result.type";

/** A `packages` glob as a whole-path regular expression: `**` any depth, `*` one segment, the rest literal. */
const globRegex = (glob: string): RegExp =>
  new RegExp(
    `^${glob
      .replace(/^\.\//, "")
      .replace(/\/$/, "")
      .split(/(\*\*|\*)/)
      .map((part) =>
        part === "**"
          ? ".*"
          : part === "*"
            ? "[^/]*"
            : part.replaceAll(/[.+?^${}()|[\]\\]/g, String.raw`\$&`),
      )
      .join("")}$`,
  );

/**
 * Whether a `packages` glob includes `member`, ignoring the `!` globs.
 *
 * @param globs - the `packages` list of the workspace.
 * @param member - the member folder, relative to the workspace root, forward slashes.
 */
const includes = (globs: readonly string[], member: string): boolean =>
  globs.some((glob) => !glob.startsWith("!") && globRegex(glob).test(member));

/** The `!` glob that excludes `member`, if any: pnpm applies it whatever its place in the list. */
const exclusionOf = (globs: readonly string[], member: string): string | undefined =>
  globs.find((glob) => glob.startsWith("!") && globRegex(glob.slice(1)).test(member));

/**
 * The workspace text with `glob` added to `packages` when no glob there covers `member`.
 *
 * @param workspace - the text of `pnpm-workspace.yaml`.
 * @param member - the new member's folder, relative to the workspace root (`apps/studio`).
 * @param glob - the glob to add when the member is not covered (`apps/*`).
 * @returns the text to write and the glob added, if any.
 * @throws Error when a `!` glob excludes the member: adding a glob cannot undo it, and removing it is the developer's
 *         call.
 * @example
 * ensureWorkspaceGlob("packages:\n  - services/*\n", "apps/studio", "apps/*");
 * // { text: "packages:\n  - services/*\n  - apps/*\n", added: "apps/*" }
 */
export function ensureWorkspaceGlob(
  workspace: string,
  member: string,
  glob: string,
): WorkspaceGlobResult {
  const parsed: unknown = parse(workspace);
  const packages =
    typeof parsed === "object" && parsed !== null && "packages" in parsed
      ? (parsed as { packages: unknown }).packages
      : undefined;
  const globs = Array.isArray(packages)
    ? packages.filter((entry): entry is string => typeof entry === "string")
    : [];
  const exclusion = exclusionOf(globs, member);
  if (exclusion !== undefined)
    throw new Error(
      `pnpm-workspace.yaml excludes ${member} with "${exclusion}"; remove that glob, then run stackra new again`,
    );
  if (includes(globs, member)) return { text: workspace, added: undefined };

  // A block list: insert one item after its last item, in the same indentation, so nothing else moves.
  const lines = workspace.split("\n");
  const key = lines.findIndex((line) => /^packages:\s*(#.*)?$/.test(line));
  if (key !== -1) {
    let last = -1;
    let indent = "  ";
    for (let index = key + 1; index < lines.length; index++) {
      const line = lines[index] ?? "";
      const item = /^(\s+)-\s/.exec(line);
      if (item) {
        last = index;
        indent = item[1] ?? indent;
        continue;
      }
      // Comments and blank lines may sit between the items; anything at column 0 ends the list.
      if (line.trim() === "" || /^\s+#/.test(line)) continue;
      break;
    }
    if (last !== -1 || globs.length === 0) {
      const at = last === -1 ? key : last;
      // The kinds' globs (`apps/*`, `packages/*\/*`) start with a letter, so they need no YAML quoting.
      lines.splice(at + 1, 0, `${indent}- ${glob}`);
      return { text: lines.join("\n"), added: glob };
    }
  }

  // A flow list (`packages: [a, b]`) or no `packages` key: the document model keeps the comments.
  const document = parseDocument(workspace);
  document.set("packages", [...globs, glob]);
  return { text: document.toString(), added: glob };
}
