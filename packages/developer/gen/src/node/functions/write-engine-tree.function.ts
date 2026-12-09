/**
 * Stackra file contract:
 * Purpose: `writeEngineTree(member, engine, files)`, the engine root of a service: an overlay of the member outside
 *          the source tree, where the node engine runs (ADR 0091, amendment of 2026-12-09). Every folder that holds an
 *          engine file (`isEngineOutput`: `encore.app`, `stackra-encore/**`, the wiring suite and its config) is a real
 *          folder there; every other entry of the member beside them (`src`, `node_modules`, `.stackra/entry`,
 *          `package.json`, `tsconfig.json` and the rest) is a link to the member's own, so the engine resolves the
 *          member's `#` imports through its tsconfig `paths`, its packages through `node_modules`, and the generated
 *          services' relative imports (`../../.stackra/entry/server`) exactly as it did with the tree in the member.
 *          The engine files are written there (only when their content changed, so a watching engine reloads only on a
 *          real change); a file a previous run wrote that this run did not produce is deleted, and so is a link whose
 *          member entry is gone.
 * Boundary: writes only under `engine`, never in `member`; every folder it makes is private (mode 0700), as the
 *           engine cache's own are. Entries the engine itself creates in its root (`.encore/`,
 *           its local identity; `encore.gen/`) are kept: nothing in `engine` is deleted unless it is a stale link, or a
 *           stale engine file. The member's own `encore.app`, `stackra-encore`, `.encore` and `encore.gen` (left by an
 *           older Stackra) and its `.gitignore` (which the engine appends to) are never linked into the engine root.
 * Runtime: node
 * Governing contract: ADR 0091 (amendment of 2026-12-09); STA-3916.
 */
import {
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  readlinkSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";

import { isEngineOutput } from "#core/functions/is-engine-output.function";
import type { GeneratedFile } from "#core/types/generated-file.type";

/**
 * Root entries of the member that are never linked: an older Stackra's engine output, the engine's own folders, and
 * the member's `.gitignore`, which the engine appends its own names to in its app root (a link would carry that write
 * into the member and leave git status dirty); the engine writes its own there instead.
 */
const NEVER_LINKED = new Set([
  "encore.app",
  "stackra-encore",
  ".encore",
  "encore.gen",
  ".gitignore",
]);

/** The `lstat` of `path`, or undefined when nothing is there (a broken link included is something). */
function lstatOf(path: string): ReturnType<typeof lstatSync> | undefined {
  try {
    return lstatSync(path);
  } catch {
    return undefined;
  }
}

/** The folders, relative and `/`-separated, that hold the engine files: each file's ancestors, the root (`""`) first. */
function realFolders(files: readonly GeneratedFile[]): string[] {
  const folders = new Set<string>([""]);
  for (const file of files) {
    const parts = file.path.split("/").slice(0, -1);
    for (let depth = 1; depth <= parts.length; depth += 1)
      folders.add(parts.slice(0, depth).join("/"));
  }
  // oxlint-disable-next-line unicorn/no-array-sort -- sorts a copy made here; toSorted is ES2023 and the base lib is ES2022
  return [...folders].sort((a, b) => a.split("/").length - b.split("/").length);
}

/**
 * The mode of every folder this writes: the engine root sits in the per-user engine cache, whose folders the CLI
 * trusts only when neither the group nor others may write them (`secureEngineCache`), so a folder made here first
 * (a `stackra gen --engine` before the engine is fetched) is made as private as the engine's own.
 */
const FOLDER_MODE = 0o700;

/** Makes `path` a real folder: a link or file there is removed first. */
function ensureFolder(path: string): void {
  const stat = lstatOf(path);
  if (stat !== undefined && !stat.isDirectory()) rmSync(path, { force: true });
  mkdirSync(path, { recursive: true, mode: FOLDER_MODE });
}

/** The real files under the real folder `path` (links not followed), relative to it with `/` separators. */
function realFilesUnder(path: string, prefix = ""): string[] {
  return readdirSync(path, { withFileTypes: true }).flatMap((entry) => {
    const rel = prefix === "" ? entry.name : `${prefix}/${entry.name}`;
    if (entry.isDirectory()) return realFilesUnder(join(path, entry.name), rel);
    return entry.isFile() ? [rel] : [];
  });
}

/**
 * Makes `path` (`rel` in the engine root) a link to `target`, replacing whatever else is there, and returns the engine
 * files a real folder there held (one a previous run made real for an engine file this run no longer produces).
 */
function ensureLink(path: string, rel: string, target: string): string[] {
  const stat = lstatOf(path);
  if (stat?.isSymbolicLink() === true && readlinkSync(path) === target) return [];
  const removed =
    stat?.isDirectory() === true
      ? realFilesUnder(path, rel).filter((file) => isEngineOutput(file))
      : [];
  if (stat !== undefined) rmSync(path, { recursive: true, force: true });
  symlinkSync(target, path);
  return removed;
}

/**
 * Writes the engine root of the member at `member` into `engine`.
 *
 * @param member - the member root, absolute.
 * @param engine - the engine root, absolute, outside the source tree.
 * @param files - the engine files of this run (`isEngineOutput`), paths relative to the member root.
 * @returns the engine files written, relative, and the stale ones deleted.
 * @example
 * writeEngineTree("/repo/services/shop", "/home/me/.cache/stackra/engine/apps/1a2b/services/shop", engineFiles);
 * // ["encore.app", "stackra-encore/shop/api.ts", …] on a first run, [] when nothing changed
 */
export function writeEngineTree(
  member: string,
  engine: string,
  files: readonly GeneratedFile[],
): string[] {
  const produced = new Set(files.map((file) => file.path));
  const folders = realFolders(files);
  const real = new Set(folders);
  const changed: string[] = [];
  for (const folder of folders) {
    const here = join(engine, folder);
    ensureFolder(here);
    const source = join(member, folder);
    // A folder inside the generated services (`stackra-encore/…`) is the engine tree's alone: an older Stackra's
    // copy of it in the member is never linked.
    const owned = (folder !== "" && isEngineOutput(`${folder}/`)) || !existsSync(source);
    const entries = owned ? [] : readdirSync(source);
    for (const name of entries) {
      const path = folder === "" ? name : `${folder}/${name}`;
      if (real.has(path) || produced.has(path)) continue;
      if (folder === "" && NEVER_LINKED.has(name)) continue;
      changed.push(...ensureLink(join(here, name), path, join(source, name)));
    }
    // What is no longer wanted here: a link whose member entry is gone, and an engine file this run did not produce;
    // in a folder only the engine tree has (`stackra-encore/…`), anything this run did not produce.
    for (const name of readdirSync(here)) {
      const path = folder === "" ? name : `${folder}/${name}`;
      if (real.has(path) || produced.has(path)) continue;
      const stat = lstatOf(join(here, name));
      const staleLink = stat?.isSymbolicLink() === true && !entries.includes(name);
      if (staleLink || owned || isEngineOutput(path)) {
        rmSync(join(here, name), { recursive: true, force: true });
        if (!staleLink) changed.push(path);
      }
    }
  }
  for (const file of files) {
    const path = join(engine, file.path);
    const stat = lstatOf(path);
    if (stat?.isFile() === true && readFileSync(path, "utf8") === file.content) continue;
    if (stat !== undefined) rmSync(path, { recursive: true, force: true });
    mkdirSync(dirname(path), { recursive: true, mode: FOLDER_MODE });
    writeFileSync(path, file.content);
    changed.push(file.path);
  }
  return changed;
}
