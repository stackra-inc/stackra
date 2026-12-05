/**
 * Stackra file contract:
 * Purpose: `writeGeneratedFiles(memberRoot, files)`, writes a plan all or nothing. First every new folder is made one
 *          level at a time (each checked to be a real folder, never a link) and every file's text goes to a temporary
 *          sibling opened with exclusive create; then each new file is linked into place (a hard link, which fails
 *          rather than replace a file that appeared since the check) and each updated file is renamed over its old
 *          self. When any step fails, everything this call made is removed again: the files linked into place, the
 *          temporary files and the new folders, and an updated file gets its old text back. So a `write_failed`
 *          leaves the member as it was and the same call can simply be made again.
 * Boundary: writes only under `memberRoot`; kept files are never opened. The caller runs `checkGeneratedPaths` first.
 *           Residual risk: between the folder checks and the writes a concurrent local process could swap a folder
 *           for a link; Node has no `openat` walk with `O_NOFOLLOW`, so the leaf is protected (`wx`, `link`) and the
 *           real path of each folder is checked again after it is made, which is enough for a developer tool.
 * Runtime: node
 * Governing contract: STA-3294 question 7 (no symlink writes; never overwrite; review M1 and L1).
 */
import {
  linkSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { basename, dirname, join, sep } from "node:path";

import { parentFolders } from "#node/functions/parent-folders.function";
import type { GeneratedFile } from "#node/types/generated-file.type";

/** The temporary sibling a file's text is written to before it moves into place. */
const temporaryOf = (target: string): string =>
  join(dirname(target), `.${basename(target)}.${process.pid}.${Date.now()}.stackra-tmp`);

/**
 * Writes the files, or nothing.
 *
 * @param memberRoot - the member's real root.
 * @param files - the plan.
 * @throws Error when a folder on the way is a link or a file, a file exists (`EEXIST`) or a write fails; by then
 *         everything this call made has been removed and every updated file restored.
 * @example
 * writeGeneratedFiles("/repo/services/example", plan.files);
 */
export function writeGeneratedFiles(memberRoot: string, files: readonly GeneratedFile[]): void {
  const folders: string[] = [];
  const temporaries: string[] = [];
  const placed: string[] = [];
  const restored: { readonly target: string; readonly text: string }[] = [];
  try {
    const staged: {
      readonly file: GeneratedFile;
      readonly target: string;
      readonly temporary: string;
    }[] = [];
    for (const file of files) {
      if (file.status === "keep") continue;
      let at = memberRoot;
      for (const folder of parentFolders(memberRoot, file.path)) {
        at = folder.at;
        const stats = lstatSync(at, { throwIfNoEntry: false });
        if (stats === undefined) {
          mkdirSync(at);
          folders.push(at);
        } else if (stats.isSymbolicLink() || !stats.isDirectory())
          throw new Error(`${file.path}: ${folder.name} is not a real folder`);
      }
      // The folder's real path must still be the member's: nothing above it was swapped for a link meanwhile.
      if (realpathSync(at) !== at || !(at === memberRoot || at.startsWith(memberRoot + sep)))
        throw new Error(`${file.path}: the folder resolves outside the member`);
      const target = join(memberRoot, file.path);
      const temporary = temporaryOf(target);
      writeFileSync(temporary, file.content, { flag: "wx" });
      temporaries.push(temporary);
      staged.push({ file, target, temporary });
    }
    for (const { file, target, temporary } of staged) {
      if (file.status === "create") {
        linkSync(temporary, target);
        placed.push(target);
      } else {
        restored.push({ target, text: readFileSync(target, "utf8") });
        renameSync(temporary, target);
        temporaries.splice(temporaries.indexOf(temporary), 1);
      }
    }
    for (const temporary of temporaries.splice(0)) rmSync(temporary, { force: true });
  } catch (error) {
    for (const target of placed) rmSync(target, { force: true });
    for (const { target, text } of restored) writeFileSync(target, text);
    for (const temporary of temporaries) rmSync(temporary, { force: true });
    for (const folder of folders.toReversed()) {
      // A folder something else wrote into meanwhile stays; the original error is the one to report.
      try {
        rmdirSync(folder);
      } catch {
        // left in place
      }
    }
    throw error;
  }
}
