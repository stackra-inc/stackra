/**
 * Stackra file contract:
 * Purpose: `writeGeneratedFiles(memberRoot, files)`, writes a plan all or nothing. First every new folder is made one
 *          level at a time (each checked to be a real folder, never a link) and every file's text goes to a temporary
 *          sibling opened with exclusive create. Then each new file moves into place with a hard link, which fails
 *          rather than replace a file that appeared since the check; on a file system without hard links (FAT32,
 *          exFAT, some network, FUSE and sync mounts answer EPERM, ENOTSUP or ENOSYS) it falls back to a rename after
 *          checking the target is still absent. Each updated file is first kept as a backup sibling and then renamed
 *          over. When any step fails, everything this call made is removed again: the files placed, the temporary
 *          files and the new folders, and an updated file gets its backup renamed back, atomically. Each rollback step
 *          is tried on its own, so one failing step never hides the original error or skips the rest. So a
 *          `write_failed` leaves the member as it was and the same call can simply be made again.
 * Boundary: writes only under `memberRoot`; kept files are never opened. The caller runs `checkGeneratedPaths` first.
 *           Every temporary file and backup is a sibling of its target, so a link or rename never crosses a file
 *           system. Removing the temporaries after a complete write is best effort and never undoes the write.
 *           Residual risks, accepted for a developer tool: between the folder checks and the writes a concurrent
 *           local process could swap a folder for a link (Node has no `openat` walk with `O_NOFOLLOW`; each folder's
 *           real path is checked again after it is made); the rename fallback has a window in which a file created
 *           meanwhile would be replaced; and on Windows a rename over a `package.json` an editor or pnpm holds open
 *           fails with EPERM or EBUSY, which rolls back cleanly as `write_failed`.
 * Runtime: node
 * Governing contract: STA-3294 question 7 (no symlink writes; never overwrite; review M1, L1 and R1 to R3).
 */
import {
  linkSync,
  lstatSync,
  mkdirSync,
  realpathSync,
  renameSync,
  rmdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { basename, dirname, join, sep } from "node:path";

import { parentFolders } from "#node/functions/parent-folders.function";
import type { GeneratedFile } from "#node/types/generated-file.type";

/** The codes of a file system that has no hard links. */
const NO_LINKS = new Set(["EPERM", "ENOTSUP", "ENOSYS", "EOPNOTSUPP"]);

/** A sibling of `target` named for this call (`.package.json.<pid>.<time>.<tag>`), never a name a user picks. */
const siblingOf = (target: string, tag: string): string =>
  join(dirname(target), `.${basename(target)}.${process.pid}.${Date.now()}.${tag}`);

/** Runs a rollback step; a failing step is skipped so the rest still runs and the original error is the one thrown. */
const attempt = (step: () => void): void => {
  try {
    step();
  } catch {
    // left in place; the original error is reported
  }
};

/**
 * Moves the temporary `from` to the absent `target` without replacing anything: a hard link, or on a file system
 * without hard links a rename after checking the target is still absent.
 */
function place(from: string, target: string): void {
  try {
    linkSync(from, target);
  } catch (error) {
    if (!NO_LINKS.has((error as NodeJS.ErrnoException).code ?? "")) throw error;
    if (lstatSync(target, { throwIfNoEntry: false }) !== undefined)
      throw Object.assign(new Error(`EEXIST: ${target} appeared meanwhile`), { code: "EEXIST" });
    renameSync(from, target);
  }
}

/**
 * Keeps `target`'s current file as a backup sibling: a hard link, or a copy of its text where hard links are missing.
 *
 * @returns the backup's path.
 */
function backUp(target: string, text: string): string {
  const backup = siblingOf(target, "stackra-backup");
  try {
    linkSync(target, backup);
  } catch (error) {
    if (!NO_LINKS.has((error as NodeJS.ErrnoException).code ?? "")) throw error;
    writeFileSync(backup, text, { flag: "wx" });
  }
  return backup;
}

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
  const temporaries = new Set<string>();
  const placed: string[] = [];
  const backups: { readonly target: string; readonly backup: string }[] = [];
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
      const temporary = siblingOf(target, "stackra-tmp");
      writeFileSync(temporary, file.content, { flag: "wx" });
      temporaries.add(temporary);
      staged.push({ file, target, temporary });
    }
    for (const { file, target, temporary } of staged) {
      if (file.status === "create") {
        place(temporary, target);
        placed.push(target);
      } else {
        backups.push({ target, backup: backUp(target, file.previous ?? "") });
        renameSync(temporary, target);
      }
    }
  } catch (error) {
    for (const target of placed) attempt(() => rmSync(target, { force: true }));
    // The backup renamed back is atomic: the file is either its old self or the new text, never half written.
    for (const { target, backup } of backups) attempt(() => renameSync(backup, target));
    for (const temporary of temporaries) attempt(() => rmSync(temporary, { force: true }));
    for (const folder of folders.toReversed()) attempt(() => rmdirSync(folder));
    throw error;
  }
  // After a complete write: dropping the temporaries (a linked one is still there) and the backups is best effort and
  // never undoes the write (review R3).
  for (const temporary of temporaries) attempt(() => rmSync(temporary, { force: true }));
  for (const { backup } of backups) attempt(() => rmSync(backup, { force: true }));
}
