/**
 * Stackra file contract:
 * Purpose: `designCheck(input, sources)`, the `design_check` tool: checks a board file or folder under the working
 *          directory with `checkBoards` (type check, imports, raw colours and elements, inline styles, HeroUI prop
 *          names, one main action, icon names) and returns the findings with file, line, rule and the Stackra way,
 *          at most `FINDING_LIMIT` of them. `ok` is false when there is any error.
 * Boundary: reads only under the working directory: a path that leaves it, or a link that resolves outside it, is
 *           refused before anything is read (not even whether it exists is said). Writes nothing: the compiler runs
 *           with `--noEmit`. Headless: no browser runs.
 * Runtime: node
 * Governing contract: STA-3660 (`design:check` of the stackra-design kit).
 */
import { existsSync, realpathSync, statSync } from "node:fs";
import { dirname, isAbsolute, join, relative, resolve } from "node:path";

import { checkBoards } from "#node/design/functions/check-boards.function";
import { designFailure } from "#node/design/functions/design-failure.function";
import type { DesignDocument } from "#node/design/types/design-document.type";
import type { DesignSources } from "#node/design/types/design-sources.type";

/** The most findings one answer carries. */
const FINDING_LIMIT = 200;

/** Whether `path` is `base` or under it. */
const isUnder = (base: string, path: string): boolean => {
  const from = relative(base, path);
  return from !== ".." && !from.startsWith("../") && !isAbsolute(from);
};

/**
 * The board check of a path.
 *
 * @param input - the board file or folder (from the working directory) and an optional tsconfig.
 * @param sources - the design sources; only the working directory is read from them.
 * @example
 * designCheck({ path: "boards" }, sources).findings; // [{ file: "boards/a.board.tsx", line: 4, rule: "raw-colour", … }]
 */
export function designCheck(
  input: { readonly path: string; readonly tsconfig?: string | undefined },
  sources: DesignSources,
): DesignDocument {
  const cwd = realpathSync(sources.cwd);
  const wanted = resolve(cwd, input.path);
  if (!isUnder(cwd, wanted))
    return designFailure(
      "outside-working-directory",
      `"${input.path}" is outside the working directory ${cwd}; design_check reads only under it.`,
    );
  if (!existsSync(wanted))
    return designFailure("not-found", `No file or folder at "${input.path}" under ${cwd}.`);
  // A link inside the working directory that points outside it is outside too.
  const real = realpathSync(wanted);
  if (!isUnder(cwd, real))
    return designFailure(
      "outside-working-directory",
      `"${input.path}" resolves outside the working directory ${cwd}; design_check reads only under it.`,
    );
  // The project folder: the nearest folder at or above the path, no higher than the working directory, with a tsconfig.
  let root = cwd;
  for (let dir = statSync(real).isDirectory() ? real : dirname(real); ; dir = dirname(dir)) {
    if (existsSync(join(dir, "tsconfig.json"))) {
      root = dir;
      break;
    }
    if (dir === cwd || !isUnder(cwd, dir)) break;
  }
  if (input.tsconfig !== undefined) {
    const config = resolve(root, input.tsconfig);
    // A tsconfig that is a link to a file outside the working directory is refused like one outside it.
    const isInside =
      isUnder(root, config) && existsSync(config) && isUnder(cwd, realpathSync(config));
    if (!isInside)
      return designFailure("tsconfig-not-found", `No tsconfig "${input.tsconfig}" under ${root}.`);
  }
  const report = checkBoards(root, [relative(root, real) || "."], {
    noEmit: true,
    ...(input.tsconfig === undefined ? {} : { tsconfig: input.tsconfig }),
  });
  const { findings, ok, ...summary } = report;
  return {
    ok,
    path: input.path,
    projectFolder: root,
    ...summary,
    findings: findings.slice(0, FINDING_LIMIT),
    ...(findings.length > FINDING_LIMIT
      ? { truncated: `Showing ${FINDING_LIMIT} of ${findings.length} findings.` }
      : {}),
    note:
      "Runs the project's own TypeScript (node_modules/.bin/tsc, --noEmit) and reads the icon registry of its " +
      "installed @stackra/ui.",
  };
}
