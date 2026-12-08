/**
 * Stackra file contract:
 * Purpose: `checkBoards(root, paths, options?)`, the board check behind `design_check`: the type check with the
 *          project's own compiler, then `lintBoard` on every `.ts` and `.tsx` file under the paths, with the icon names
 *          of the installed `@stackra/ui` plus the app's own (`options.extraIcons` and `"icons"` of
 *          `stackra.config.json` at the root). A checked file no tsconfig reaches is an error (nothing looked at its
 *          types); a solution tsconfig is followed through its references; a compiler that is missing or did not
 *          finish, or an icon registry that cannot be read, is an `environment` error, never a pass. `ok` is true when
 *          there is no error and at least one file was checked.
 * Boundary: reads files and runs `node_modules/.bin/tsc` of the project (or the nearest folder above it); with
 *           `noEmit` it passes `--noEmit --incremental false --composite false`, so nothing is written, tsbuildinfo
 *           included. Each compiler run is stopped after `timeoutMs` (`BOARD_CHECK_TIMEOUT_MS` by default) and reported
 *           as an `environment` error, so a hung compiler never hangs its caller. A solution config's references are
 *           followed only while they stay under the root, so the check never runs a config from outside it. It
 *           prints nothing and never ends the process. No browser runs: the check is headless.
 * Runtime: node
 * Governing contract: STA-3660 (the board checker of the stackra-design kit).
 */
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, realpathSync, statSync } from "node:fs";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";

import { BOARD_CHECK_TIMEOUT_MS } from "#node/design/constants/board-check-timeout-ms.constant";
import { BOARD_ENVIRONMENT_RULE } from "#node/design/constants/board-environment-rule.constant";
import { UI_ICON_REGISTRY } from "#node/design/constants/ui-icon-registry.constant";
import { findInNodeModules } from "#node/design/functions/find-in-node-modules.function";
import { lintBoard } from "#node/design/functions/lint-board.function";
import { registeredIcons } from "#node/design/functions/registered-icons.function";
import { stripComments } from "#node/design/functions/strip-comments.function";
import type { BoardCheckOptions } from "#node/design/types/board-check-options.type";
import type { BoardCheckReport } from "#node/design/types/board-check-report.type";
import type { BoardFinding } from "#node/design/types/board-finding.type";

const TSC_ERROR = /^(.+?)\((\d+),\d+\): error (TS\d+): (.*)$/;
const TSC_GLOBAL_ERROR = /^error (TS\d+): (.*)$/;

/** The file at the project root that lists the icon names the app registers itself. */
const EXTRA_ICONS_FILE = "stackra.config.json";

/**
 * How the compiler is spawned. Its output can be large; it is read whole, never streamed to the client. `timeout`
 * stops a run that hangs (the error is then `ETIMEDOUT`), since the caller waits on it synchronously.
 */
const spawnOptions = (timeoutMs: number) =>
  ({ encoding: "utf8", maxBuffer: 64 * 1024 * 1024, timeout: timeoutMs }) as const;

/** Whether `path` (from the root, or absolute) is the root or under it. */
const isUnderRoot = (root: string, path: string): boolean => {
  const from = relative(root, resolve(root, path));
  return from !== ".." && !from.startsWith(`..${sep}`) && !isAbsolute(from);
};

/** What one type check found. */
type TypeCheck = {
  command: string;
  findings: BoardFinding[];
  elsewhere: number;
  /** Every project file the compilers named; empty when no config reached anything. */
  reached: Set<string>;
};

const realPath = (path: string) => (existsSync(path) ? realpathSync(path) : path);

/** JSON with comments and trailing commas, as tsc reads a tsconfig. */
const looseJson = (text: string): unknown =>
  JSON.parse(stripComments(text).replaceAll(/,(\s*[}\]])/g, "$1"));

/** The compiler of the project, or of the nearest folder above it that has one: a workspace hoists node_modules. */
const findTsc = (root: string) =>
  findInNodeModules(root, ".bin/tsc") ?? join(root, "node_modules/.bin/tsc");

/**
 * The tsconfigs a solution config points at, as paths from the root. A reference that leaves the root is dropped: the
 * check reads and runs nothing from outside the folder it was given.
 */
function referencedConfigs(root: string, config: string): string[] {
  try {
    const references = (
      looseJson(readFileSync(join(root, config), "utf8")) as { references?: unknown }
    ).references;
    if (!Array.isArray(references)) return [];
    return references.flatMap((reference: { path?: unknown }) => {
      if (typeof reference?.path !== "string") return [];
      const path = resolve(root, dirname(config), reference.path);
      if (!isUnderRoot(root, path)) return [];
      const file =
        existsSync(path) && statSync(path).isDirectory() ? join(path, "tsconfig.json") : path;
      return existsSync(file) ? [relative(root, file).split(sep).join("/")] : [];
    });
  } catch {
    return [];
  }
}

/** The project files a tsconfig reaches. The compiler names every file it reads, the libraries too. */
function reachedFiles(root: string, config: string, timeoutMs: number): Set<string> {
  const listed =
    spawnSync(findTsc(root), ["-p", config, "--listFilesOnly"], {
      cwd: root,
      ...spawnOptions(timeoutMs),
    }).stdout ?? "";
  return new Set(
    listed
      .split("\n")
      .filter((line) => line !== "" && !line.includes("/node_modules/"))
      .map(realPath),
  );
}

/**
 * Runs the root's own compiler and keeps the errors in the checked paths; a config error belongs to every path. A
 * config with no files of its own but `references` is a solution config: the checked files are checked through the
 * referenced configs that reach them.
 */
function compile(
  root: string,
  config: string,
  files: readonly string[],
  targets: readonly string[],
  noEmit: boolean,
  timeoutMs: number,
  depth = 0,
): TypeCheck {
  const tsc = findTsc(root);
  // --noEmit alone still writes tsconfig.tsbuildinfo when the project is incremental or composite, so those are off.
  const args = [
    "--pretty",
    "false",
    "-p",
    config,
    ...(noEmit ? ["--noEmit", "--incremental", "false", "--composite", "false"] : []),
  ];
  const command = `tsc ${args.join(" ")}`;
  const reached = reachedFiles(root, config, timeoutMs);
  const references = reached.size === 0 && depth < 4 ? referencedConfigs(root, config) : [];
  if (references.length > 0) {
    const parts = references.map((reference) => ({
      reference,
      reached: reachedFiles(root, reference, timeoutMs),
    }));
    const union = new Set(parts.flatMap((part) => [...part.reached]));
    // Only the referenced configs that reach a checked file run; the others cannot say anything about it.
    const used = parts.filter((part) =>
      files.some((file) => part.reached.has(realPath(join(root, file)))),
    );
    const results = used.map((part) =>
      compile(root, part.reference, files, targets, noEmit, timeoutMs, depth + 1),
    );
    return {
      command: results.length > 0 ? results.map((result) => result.command).join(" && ") : command,
      elsewhere: results.reduce((sum, result) => sum + result.elsewhere, 0),
      findings: results.flatMap((result) => result.findings),
      reached: union,
    };
  }
  const run = spawnSync(tsc, args, { cwd: root, ...spawnOptions(timeoutMs) });
  const environment = (message: string): TypeCheck => ({
    command,
    elsewhere: 0,
    findings: [{ file: config, line: 0, rule: BOARD_ENVIRONMENT_RULE, severity: "error", message }],
    reached,
  });
  if (run.error !== undefined) {
    const code = (run.error as NodeJS.ErrnoException).code;
    return environment(
      code === "ENOENT"
        ? `tsc not found in node_modules/.bin of ${root} or any folder above it. Install the project's dependencies.`
        : code === "ETIMEDOUT"
          ? `tsc did not finish within ${String(timeoutMs)} ms and was stopped, so the types were not checked.`
          : `tsc did not run: ${run.error.message}`,
    );
  }
  const errors: { file: string; line: number; text: string }[] = [];
  for (const line of `${run.stdout}\n${run.stderr}`.split("\n")) {
    const inFile = TSC_ERROR.exec(line);
    const global = TSC_GLOBAL_ERROR.exec(line);
    const last = errors.at(-1);
    if (inFile !== null)
      errors.push({
        file: inFile[1] ?? "",
        line: Number(inFile[2]),
        text: `${inFile[3]} ${inFile[4]}`,
      });
    else if (global !== null)
      errors.push({ file: config, line: 0, text: `${global[1]} ${global[2]}` });
    // An indented line explains the error above it; the deepest one names the cause, so it replaces the summary.
    else if (last !== undefined && /^\s+\S/.test(line))
      last.text = `${last.text.split(" ")[0]} ${line.trim()}`;
  }
  // A compiler that ended badly without naming one error crashed or was cut off: its output is not a result.
  if (run.status !== 0 && errors.length === 0) {
    const first =
      `${run.stderr}\n${run.stdout}`.split("\n").find((line) => line.trim() !== "") ??
      `exit status ${String(run.status)}${run.signal === null ? "" : `, signal ${run.signal}`}`;
    return environment(
      `tsc did not complete, so the types were not checked: ${first.trim().slice(0, 200)}`,
    );
  }
  const mine = errors.filter(
    (error) =>
      error.file === config ||
      targets.some(
        (path) => path === "." || error.file === path || error.file.startsWith(`${path}/`),
      ),
  );
  return {
    command,
    elsewhere: errors.length - mine.length,
    findings: mine.map(({ file, line, text }) => ({
      file,
      line,
      rule: "type-check",
      severity: "error",
      message: text.length > 220 ? `${text.slice(0, 219)}…` : text,
    })),
    reached,
  };
}

/**
 * The type check of the checked files. A checked file no config reaches is an error too; when no file at all is
 * reached and no config error says why, that is an error, never a pass.
 */
function typeCheck(
  root: string,
  config: string,
  files: readonly string[],
  targets: readonly string[],
  noEmit: boolean,
  timeoutMs: number,
): TypeCheck {
  const result = compile(root, config, files, targets, noEmit, timeoutMs);
  const isExplained = result.reached.size === 0 && result.findings.length > 0;
  const missed = isExplained
    ? []
    : files.filter((file) => !result.reached.has(realPath(join(root, file))));
  const message =
    referencedConfigs(root, config).length > 0
      ? `${config} is a solution config and none of the configs it references reach this file, so its types were ` +
        "not checked. Add the file to one of them, or pass the tsconfig that includes it."
      : result.reached.size === 0
        ? `${config} reaches no files, so this file's types were not checked. Add it to "include", or pass another ` +
          "tsconfig."
        : `${config} does not reach this file, so its types were not checked. Add it to "include", or pass another ` +
          "tsconfig.";
  return {
    ...result,
    findings: [
      ...result.findings,
      ...missed.map((file): BoardFinding => ({
        file,
        line: 0,
        rule: "type-check",
        severity: "error",
        message,
      })),
    ],
  };
}

/** The .ts and .tsx files of the targets, from the root, and the source files of other kinds that are not read. */
function sourceFiles(
  root: string,
  targets: readonly string[],
): { files: string[]; skipped: string[] } {
  const files = new Set<string>();
  const skipped = new Set<string>();
  const visit = (path: string, isFolder: boolean) => {
    if (!isFolder) {
      if (/\.tsx?$/.test(path) && !path.endsWith(".d.ts")) files.add(path);
      else if (/\.(?:jsx?|mjs|cjs|mts|cts)$/.test(path) && !/\.d\.[mc]?ts$/.test(path))
        skipped.add(path);
      return;
    }
    // Installed packages and hidden folders hold no boards, and walking them is slow.
    for (const entry of readdirSync(join(root, path), { withFileTypes: true })) {
      const isSkipped =
        entry.isDirectory() && (entry.name === "node_modules" || entry.name.startsWith("."));
      if (!isSkipped && (entry.isDirectory() || entry.isFile()))
        visit(path === "." ? entry.name : `${path}/${entry.name}`, entry.isDirectory());
    }
  };
  for (const target of targets) visit(target, statSync(join(root, target)).isDirectory());
  return { files: [...files].toSorted(), skipped: [...skipped].toSorted() };
}

/** The icon names the app registers itself: `options.extraIcons`, and "icons" in stackra.config.json at the root. */
function extraIconNames(
  root: string,
  options: BoardCheckOptions,
): { names: string[]; findings: BoardFinding[] } {
  const names = [...(options.extraIcons ?? [])];
  const path = join(root, EXTRA_ICONS_FILE);
  if (!existsSync(path)) return { names, findings: [] };
  try {
    const icons: unknown = (looseJson(readFileSync(path, "utf8")) as { icons?: unknown }).icons;
    if (icons === undefined) return { names, findings: [] };
    if (!Array.isArray(icons) || !icons.every((name) => typeof name === "string"))
      throw new Error('"icons" must be an array of icon names');
    return { names: [...names, ...(icons as string[])], findings: [] };
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    return {
      names,
      findings: [
        {
          file: EXTRA_ICONS_FILE,
          line: 0,
          rule: "unknown-icon",
          severity: "error",
          message: `${EXTRA_ICONS_FILE} could not be read, so its icon names were not used: ${reason}`,
        },
      ],
    };
  }
}

/**
 * Checks files and folders under a project folder: the type check, the lint and the icon names.
 *
 * @param root - the project folder (it holds the tsconfig; node_modules is found there or above it).
 * @param paths - files or folders under the root, from the root or absolute.
 * @param options - the tsconfig, `noEmit` and the app's own icon names.
 * @returns the report; `ok` is true when there is no error and at least one file was checked.
 * @example
 * checkBoards("/work/app", ["boards"], { noEmit: true }).ok; // false when a board has an error
 */
export function checkBoards(
  root: string,
  paths: readonly string[],
  options: BoardCheckOptions = {},
): BoardCheckReport {
  const started = Date.now();
  const base = resolve(root);
  const targets: string[] = [];
  const lost: BoardFinding[] = [];
  for (const path of paths) {
    const target = relative(base, resolve(base, path)).split(sep).join("/") || ".";
    const isInside = target !== ".." && !target.startsWith("../") && !isAbsolute(target);
    if (isInside && existsSync(join(base, target))) targets.push(target);
    else
      lost.push({
        file: path,
        line: 0,
        rule: "path",
        severity: "error",
        message: isInside
          ? "No such file or folder under the root."
          : "This path is outside the root.",
      });
  }
  const { files, skipped } = sourceFiles(base, targets);
  const types = typeCheck(
    base,
    options.tsconfig ?? "tsconfig.json",
    files,
    targets,
    options.noEmit === true,
    options.timeoutMs ?? BOARD_CHECK_TIMEOUT_MS,
  );
  const defaults = registeredIcons(base);
  const extra = extraIconNames(base, options);
  const icons = new Set([...defaults, ...extra.names]);
  // A check that cannot read its list must fail, not pass with nothing to compare against.
  const unread: BoardFinding[] =
    defaults.size > 0
      ? []
      : [
          {
            file: UI_ICON_REGISTRY,
            line: 0,
            rule: BOARD_ENVIRONMENT_RULE,
            severity: "error",
            message: "No icon names could be read from UI_ICONS, so no icon name was checked.",
          },
        ];
  // A check that read nothing says so; targets that are all missing already have a finding of their own.
  const empty: BoardFinding[] =
    files.length > 0 || targets.length === 0
      ? []
      : [
          {
            file: targets.join(", "),
            line: 0,
            rule: "path",
            severity: "error",
            message: "No .ts or .tsx files to check here, so nothing was checked.",
          },
        ];
  // Only .ts and .tsx are read: say so for the rest, so a clean result is not taken to cover them.
  const unseen = skipped.map((file): BoardFinding => ({
    file,
    line: 0,
    rule: "path",
    severity: "warning",
    message: "Not checked: only .ts and .tsx files are read. Write boards in .tsx.",
  }));
  const findings = [
    ...lost,
    ...types.findings,
    ...unread,
    ...extra.findings,
    ...empty,
    ...unseen,
    ...files.flatMap((file) => lintBoard(file, readFileSync(join(base, file), "utf8"), icons)),
  ].toSorted(
    (a, b) => a.file.localeCompare(b.file) || a.line - b.line || a.rule.localeCompare(b.rule),
  );
  const errors = findings.filter((finding) => finding.severity === "error").length;
  return {
    ok: errors === 0 && files.length > 0,
    errors,
    warnings: findings.length - errors,
    files,
    typeCheck: {
      command: types.command,
      errors: types.findings.length,
      elsewhere: types.elsewhere,
    },
    icons: { source: UI_ICON_REGISTRY, registered: defaults.size },
    findings,
    durationMs: Date.now() - started,
  };
}
