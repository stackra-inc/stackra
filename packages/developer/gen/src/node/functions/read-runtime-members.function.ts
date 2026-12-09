/**
 * Stackra file contract:
 * Purpose: `readRuntimeMembers`, the reader of the experimental runtime folder (STA-3269): for each given service
 *          member folder, after `stackra gen` ran there, it reads the package.json `imports` map, the real folder of
 *          every runtime package (its `dependencies`, and always the engine package), and the text of every file the
 *          runtime copy carries: `src/` without tests, `.stackra/entry/`, `.stackra/gen/` and `stackra-encore/`.
 * Boundary: reads only. A package that is not installed in the member is left out (the planner then refuses the
 *           engine package if no member has it); symbolic links inside the copied folders are not followed, the same
 *           rule the engine's watcher keeps. Test files (`__tests__/`, `*.test.*`, `*.spec.*`) are not copied, since
 *           the runtime app never runs them. Package folders are given relative to the repository root, through
 *           `realpathSync`, so two members that share one pnpm store entry give one target.
 * Runtime: node
 * Governing contract: ADR 0091 (amendment of 2026-12-05, the runtime-folder spike); questionnaire section Z, check 1
 *                     (packages resolve through links, no second install).
 */
import { existsSync, lstatSync, readdirSync, readFileSync, realpathSync } from "node:fs";
import { join, relative, sep } from "node:path";

import { ENCORE_SERVICES_DIR } from "#core/constants/encore-services-dir.constant";
import type { RuntimeMember } from "#core/types/runtime-member.type";

/** The engine's package, which every service member needs in the runtime app. */
const ENGINE_PACKAGE = "encore.dev";

/** The member folders the copy carries, relative to the member root. */
const COPIED_FOLDERS: readonly string[] = [
  "src",
  ".stackra/entry",
  ".stackra/gen",
  ENCORE_SERVICES_DIR,
];

/** The files the copy carries: code, declarations, JSON data and the engine's SQL migrations. */
const COPIED_FILE = /\.(?:ts|tsx|mts|js|mjs|json|sql)$/;

/** Test files and folders, never copied. */
const TEST_FILE = /(?:^|\/)__tests__\/|\.(?:test|spec)\.[cm]?[jt]sx?$/;

/** A `/`-separated path relative to `from`. */
function posixRelative(from: string, to: string): string {
  return relative(from, to).split(sep).join("/");
}

/** Every regular file under `folder` (links and their targets skipped), relative to `memberRoot`. */
function filesUnder(memberRoot: string, folder: string, out: Map<string, string>): void {
  if (!existsSync(folder)) return;
  for (const entry of readdirSync(folder, { withFileTypes: true })) {
    const path = join(folder, entry.name);
    if (lstatSync(path).isSymbolicLink()) continue;
    if (entry.isDirectory()) {
      if (entry.name === "node_modules") continue;
      filesUnder(memberRoot, path, out);
      continue;
    }
    const file = posixRelative(memberRoot, path);
    if (COPIED_FILE.test(file) && !TEST_FILE.test(file)) out.set(file, readFileSync(path, "utf8"));
  }
}

/**
 * Reads the given service members for the runtime-folder planner.
 *
 * @param repositoryRoot - the absolute repository root (the folder of `pnpm-workspace.yaml`).
 * @param memberRoots - the service member folders, relative to the repository root (`services/catalogue`).
 * @returns one `RuntimeMember` per folder, in the order given.
 * @example
 * readRuntimeMembers("/work/app", ["services/catalogue", "services/channels"]).map((member) => member.root);
 */
export function readRuntimeMembers(
  repositoryRoot: string,
  memberRoots: readonly string[],
): RuntimeMember[] {
  return memberRoots.map((root) => {
    const memberRoot = join(repositoryRoot, root);
    const manifest = JSON.parse(readFileSync(join(memberRoot, "package.json"), "utf8")) as {
      imports?: Record<string, string | string[]>;
      dependencies?: Record<string, string>;
    };
    const packages: Record<string, string> = {};
    for (const name of new Set([ENGINE_PACKAGE, ...Object.keys(manifest.dependencies ?? {})])) {
      const installed = join(memberRoot, "node_modules", name);
      if (existsSync(installed))
        packages[name] = posixRelative(repositoryRoot, realpathSync(installed));
    }
    const files = new Map<string, string>();
    for (const folder of COPIED_FOLDERS) filesUnder(memberRoot, join(memberRoot, folder), files);
    return { root: root.split(sep).join("/"), imports: manifest.imports ?? {}, packages, files };
  });
}
