/**
 * Stackra file contract:
 * Purpose: `experimentalWatchRuntimeFolder`, the experimental dev-loop half of the runtime folder (STA-3269): the
 *          engine watches only its own root, so the sources outside it are watched here. It watches every folder of
 *          each given service member's copied trees, one non-recursive watcher per folder (Node's recursive mode on
 *          Linux lost every event after a few saves that replace the file, as `sed -i` and many editors do: the
 *          spike's first run), and after a burst of changes in a copied folder (`src/`,
 *          `.stackra/entry/`, `.stackra/gen/`, `stackra-encore/`) or the member's package.json it assembles the runtime
 *          folder again. Only changed copies are rewritten and a renamed or deleted source's copy is removed, so the
 *          engine's own watcher reloads the running app (questionnaire section Z, checks 3 and 4 for the members).
 * Boundary: runs `experimentalAssembleRuntimeFolder` and reports each sync to `onSync` with how long it took; it
 *           never starts or stops the engine. Events are coalesced for `debounceMs` (default 25 ms) so a save that
 *           writes a file in several steps gives one sync. The folder watchers are refreshed after each sync, so a
 *           new folder is watched and a removed one released. `node_modules/` and every other `.stackra/` subfolder
 *           are never watched, so the runtime folder's own writes
 *           (under the repository's `.stackra/`, outside every member) never feed back. A package of the repository
 *           (check 4) is not watched yet: that is out of the spike's first three checks.
 * Runtime: node
 * Governing contract: ADR 0091 (amendment of 2026-12-05, the runtime-folder spike); questionnaire section Z,
 *                     check 3; ADR 0091 decision 8 (the engine sees only its app root).
 */
import { existsSync, readdirSync, watch, type FSWatcher } from "node:fs";
import { join } from "node:path";

import { experimentalAssembleRuntimeFolder } from "#node/functions/assemble-runtime-folder.function";
import type { RuntimeAssembly } from "#node/types/runtime-assembly.type";

/** The member folders whose trees the copy carries, relative to the member root (the reader's list). */
const COPIED_FOLDERS: readonly string[] = [
  "src",
  ".stackra/entry",
  ".stackra/gen",
  "stackra-encore",
];

/** Every folder of a tree, the root included, skipping `node_modules`. */
function foldersUnder(folder: string, out: string[]): void {
  if (!existsSync(folder)) return;
  out.push(folder);
  for (const entry of readdirSync(folder, { withFileTypes: true }))
    if (entry.isDirectory() && entry.name !== "node_modules")
      foldersUnder(join(folder, entry.name), out);
}

/**
 * Watches the given service members and keeps `.stackra/runtime/` in step.
 *
 * @param repositoryRoot - the absolute repository root.
 * @param memberRoots - the service member folders, relative to the repository root.
 * @param engineVersion - the exact engine version.
 * @param onSync - called after each sync with what it did and its duration in milliseconds.
 * @param debounceMs - how long a burst of events is coalesced before one sync.
 * @returns a function that stops every watcher.
 * @example
 * const stop = experimentalWatchRuntimeFolder(root, ["services/a"], "1.58.10", (result, ms) => console.log(ms));
 */
export function experimentalWatchRuntimeFolder(
  repositoryRoot: string,
  memberRoots: readonly string[],
  engineVersion: string,
  onSync: (result: RuntimeAssembly, durationMs: number) => void,
  debounceMs = 25,
): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const watchers = new Map<string, FSWatcher>();
  const schedule = (): void => {
    if (timer !== undefined) clearTimeout(timer);
    timer = setTimeout(sync, debounceMs);
  };
  // One non-recursive watcher per folder: the member root (for package.json) and every folder of its copied trees.
  const refresh = (): void => {
    const wanted = new Set<string>();
    for (const root of memberRoots) {
      const memberRoot = join(repositoryRoot, root);
      wanted.add(memberRoot);
      const folders: string[] = [];
      for (const folder of COPIED_FOLDERS) foldersUnder(join(memberRoot, folder), folders);
      for (const folder of folders) wanted.add(folder);
    }
    for (const [folder, watcher] of watchers)
      if (!wanted.has(folder)) {
        watcher.close();
        watchers.delete(folder);
      }
    for (const folder of wanted) {
      if (watchers.has(folder) || !existsSync(folder)) continue;
      const atRoot = memberRoots.some((root) => join(repositoryRoot, root) === folder);
      const watcher = watch(folder, (_event, name) => {
        // At a member root only package.json and the copied folders' appearance matter.
        if (
          atRoot &&
          name !== "package.json" &&
          name !== "src" &&
          name !== "stackra-encore" &&
          name !== ".stackra"
        )
          return;
        schedule();
      });
      // A watched folder that is deleted ends its watcher with an error; the next sync's refresh releases it.
      watcher.on("error", schedule);
      watchers.set(folder, watcher);
    }
  };
  const sync = (): void => {
    timer = undefined;
    const started = performance.now();
    const result = experimentalAssembleRuntimeFolder(repositoryRoot, memberRoots, engineVersion);
    onSync(result, performance.now() - started);
    refresh();
  };
  refresh();
  return () => {
    if (timer !== undefined) clearTimeout(timer);
    for (const watcher of watchers.values()) watcher.close();
    watchers.clear();
  };
}
