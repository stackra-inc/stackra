/**
 * Stackra file contract:
 * Purpose: `writeGeneratedFiles(memberRoot, files)`, writes the planned files to create inside the member: each folder
 *          on the way is created one level at a time and checked to be a real folder (never a link), and each file is
 *          opened with exclusive create (`wx`), so a file, folder or link that appeared since the check fails the
 *          write instead of being followed or overwritten.
 * Boundary: writes only under `memberRoot`, only the `create` files; kept files are never opened. The caller runs
 *           `checkGeneratedPaths` first.
 * Runtime: node
 * Governing contract: STA-3294 question 7 (no symlink writes; refuse to overwrite existing files).
 */
import { lstatSync, mkdirSync, realpathSync, writeFileSync } from "node:fs";
import { join, sep } from "node:path";

import { parentFolders } from "#node/functions/parent-folders.function";
import type { GeneratedFile } from "#node/types/generated-file.type";

/**
 * Writes the files.
 *
 * @param memberRoot - the member's real root.
 * @param files - the plan.
 * @throws Error when a folder on the way is a link or a file, or a file exists (`EEXIST`).
 * @example
 * writeGeneratedFiles("/repo/services/example", plan.files);
 */
export function writeGeneratedFiles(memberRoot: string, files: readonly GeneratedFile[]): void {
  for (const file of files) {
    if (file.status !== "create") continue;
    let at = memberRoot;
    for (const folder of parentFolders(memberRoot, file.path)) {
      at = folder.at;
      const stats = lstatSync(at, { throwIfNoEntry: false });
      if (stats === undefined) mkdirSync(at);
      else if (stats.isSymbolicLink() || !stats.isDirectory())
        throw new Error(`${file.path}: ${folder.name} is not a real folder`);
    }
    // The folder's real path must still be the member's: nothing above it was swapped for a link meanwhile.
    if (realpathSync(at) !== at || !(at === memberRoot || at.startsWith(memberRoot + sep)))
      throw new Error(`${file.path}: the folder resolves outside the member`);
    writeFileSync(join(memberRoot, file.path), file.content, { flag: "wx" });
  }
}
