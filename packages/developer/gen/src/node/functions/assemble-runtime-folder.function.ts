/**
 * Stackra file contract:
 * Purpose: `experimentalAssembleRuntimeFolder`, the experimental writer of `.stackra/runtime/` (STA-3269, loop 1
 *          step 7): it reads the given service members, plans the one engine app (`planRuntimeFolder`) and makes the
 *          folder match the plan. A file is written only when its text changes (so the engine's watcher reloads only
 *          what changed), a file the plan no longer has is deleted (a renamed or deleted source leaves no stale copy,
 *          questionnaire section Z check 3), a package link is made for each package the members resolve (no second
 *          install, check 1), and the map from each copy to its real file is written beside the folder, at
 *          `.stackra/runtime.sources.json`, outside the engine's root so writing it never triggers a reload.
 * Boundary: writes only inside `<repository>/.stackra/runtime/` and the one map file. It never deletes the engine's
 *           own entries (`RUNTIME_KEPT_ENTRIES`: the local identity folder `.encore/`, its generated client types,
 *           the `.gitignore` the engine edits; `node_modules/` is managed link by link), so the local database
 *           container keeps its name across runs (check 7). It writes nothing when the plan has a refusal and returns
 *           the refusals instead. Nothing in a default gen run or in the CLI calls it: it is exported from
 *           `@stackra/gen/node` under an `experimental` name for the spike and its fixture only, so every existing
 *           app keeps the member-root layout.
 * Runtime: node
 * Governing contract: ADR 0091 (amendment of 2026-12-05, the runtime-folder spike); questionnaire sections Z and X4;
 *                     the 2026-12-04 loop 1 plan, step 7.
 */
import {
  existsSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  readlinkSync,
  rmdirSync,
  rmSync,
  symlinkSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, relative } from "node:path";

import { RUNTIME_FOLDER } from "#core/constants/runtime-folder.constant";
import { RUNTIME_KEPT_ENTRIES } from "#core/constants/runtime-kept-entries.constant";
import { planRuntimeFolder } from "#core/functions/plan-runtime-folder.function";
import { readRuntimeMembers } from "#node/functions/read-runtime-members.function";
import type { RuntimeAssembly } from "#node/types/runtime-assembly.type";

/** Every regular file under `folder`, relative to `root`, skipping the kept top-level entries. */
function ownedFiles(root: string, folder: string, out: string[]): void {
  if (!existsSync(folder)) return;
  for (const entry of readdirSync(folder, { withFileTypes: true })) {
    const path = join(folder, entry.name);
    const rel = relative(root, path).split("\\").join("/");
    if (folder === root && RUNTIME_KEPT_ENTRIES.includes(entry.name)) continue;
    if (entry.isDirectory()) ownedFiles(root, path, out);
    else out.push(rel);
  }
}

/** Removes the empty folders left between `path`'s folder and `root` after a delete. */
function pruneEmpty(root: string, path: string): void {
  let folder = dirname(path);
  while (folder.startsWith(root) && folder !== root && readdirSync(folder).length === 0) {
    rmdirSync(folder);
    folder = dirname(folder);
  }
}

/**
 * Makes `.stackra/runtime/` match the plan for the given service members.
 *
 * @param repositoryRoot - the absolute repository root.
 * @param memberRoots - the service member folders the runtime app hosts, relative to the repository root.
 * @param engineVersion - the exact engine version the runtime package.json pins.
 * @returns what was written, deleted and linked, or the refusals.
 * @example
 * experimentalAssembleRuntimeFolder("/work/app", ["services/catalogue", "services/channels"], "1.58.10").written;
 */
export function experimentalAssembleRuntimeFolder(
  repositoryRoot: string,
  memberRoots: readonly string[],
  engineVersion: string,
): RuntimeAssembly {
  const plan = planRuntimeFolder(readRuntimeMembers(repositoryRoot, memberRoots), engineVersion);
  if (plan.errors.length > 0) return { written: [], deleted: [], linked: [], errors: plan.errors };

  const root = join(repositoryRoot, RUNTIME_FOLDER);
  mkdirSync(root, { recursive: true });

  // Files: write the new and the changed, then delete what the plan no longer has.
  const written: string[] = [];
  const planned = new Set<string>();
  for (const file of plan.files) {
    planned.add(file.path);
    const path = join(root, file.path);
    if (existsSync(path) && readFileSync(path, "utf8") === file.content) continue;
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, file.content);
    written.push(file.path);
  }
  const deleted: string[] = [];
  const existing: string[] = [];
  ownedFiles(root, root, existing);
  for (const file of existing) {
    if (planned.has(file)) continue;
    const path = join(root, file);
    rmSync(path, { force: true });
    pruneEmpty(root, path);
    deleted.push(file);
  }

  // Package links: one relative link per package, replaced when its target moved; stale links are removed.
  const linked: string[] = [];
  const wanted = new Set<string>();
  for (const link of plan.links) {
    wanted.add(link.path);
    const path = join(root, link.path);
    const target = relative(dirname(path), join(repositoryRoot, link.target));
    mkdirSync(dirname(path), { recursive: true });
    const present = lstatExists(path);
    if (present && lstatSync(path).isSymbolicLink() && readlinkSync(path) === target) continue;
    if (present) rmSync(path, { recursive: true, force: true });
    symlinkSync(target, path, "dir");
    linked.push(link.path);
  }
  removeStaleLinks(root, join(root, "node_modules"), wanted);

  // The source map file sits outside the engine's root, so writing it never makes the engine reload.
  writeFileSync(
    join(repositoryRoot, ".stackra", "runtime.sources.json"),
    `${JSON.stringify(plan.sources, null, 2)}\n`,
  );
  return { written, deleted, linked, errors: [] };
}

/** True when a path exists as an entry, even a broken link (`existsSync` follows links). */
function lstatExists(path: string): boolean {
  try {
    lstatSync(path);
    return true;
  } catch {
    return false;
  }
}

/** Removes links under `node_modules/` (one scope level deep) that the plan no longer lists. */
function removeStaleLinks(root: string, folder: string, wanted: ReadonlySet<string>): void {
  if (!existsSync(folder)) return;
  for (const entry of readdirSync(folder, { withFileTypes: true })) {
    const path = join(folder, entry.name);
    const rel = relative(root, path).split("\\").join("/");
    if (entry.name.startsWith("@") && entry.isDirectory()) {
      removeStaleLinks(root, path, wanted);
      if (readdirSync(path).length === 0) rmdirSync(path);
      continue;
    }
    if (!wanted.has(rel)) unlinkSync(path);
  }
}
