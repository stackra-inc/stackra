/**
 * Stackra file contract:
 * Purpose: `isStackraBin(bin, selfRoot?)`, whether the file `bin` (an entry of a `node_modules/.bin`) starts the
 *          Stackra CLI itself, judged by what the file is, not only by the name typed: its name in any case
 *          (`Stackra` on a case-insensitive disk), its real path (a link into an `@stackra/cli` package or into this
 *          CLI's own package folder), the same file as the folder's `stackra` (a hard link), or a short shim script
 *          that starts an `@stackra/cli` file (the form pnpm writes). `stackra x` and task overrides refuse such a tool,
 *          so neither is a second door to a `stackra` command that an agent's rules deny by name.
 * Boundary: reads the file system only (real paths, file identity, the first 4 KiB of a script); never runs the file.
 *           It cannot see through a tool that starts other programs (`cross-env stackra deploy`): that is the agent
 *           guard's job, and `x` stays "ask" there.
 * Runtime: node
 * Governing contract: amendment 2026-12-04 item A45 (open problem b, agent permissions); front-door review of
 *                     2026-12-04 (M1).
 */
import { closeSync, openSync, readSync, realpathSync, statSync } from "node:fs";
import { basename, dirname, join } from "node:path";

import { isInside } from "#node/front-door/functions/is-inside.function";

/** The CLI's package folder as it appears in any real path (pnpm's store keeps `node_modules/@stackra/cli` too). */
const CLI_FOLDER = /[/\\]node_modules[/\\]@stackra[/\\]cli[/\\]/u;

/** A shim that names a file of the CLI's package, as pnpm (`@stackra/cli/…`) or its store (`@stackra+cli@…`) write it. */
const CLI_SHIM = /@stackra[/\\]cli[/\\]|@stackra\+cli@/u;

/** The real path of `path`, or `path` itself when it cannot be resolved. */
function real(path: string): string {
  try {
    return realpathSync(path);
  } catch {
    return path;
  }
}

/** True when `a` and `b` are the same file (same device and inode); false when either is missing. */
function sameFile(a: string, b: string): boolean {
  try {
    const left = statSync(a);
    const right = statSync(b);
    return left.dev === right.dev && left.ino === right.ino;
  } catch {
    return false;
  }
}

/** True when `path` is a script (`#!` first) whose first 4 KiB start a file of the CLI's package. */
function shimStartsCli(path: string): boolean {
  let fd: number | undefined;
  try {
    fd = openSync(path, "r");
    const buffer = Buffer.alloc(4096);
    const text = buffer.toString("utf8", 0, readSync(fd, buffer, 0, buffer.length, 0));
    return text.startsWith("#!") && CLI_SHIM.test(text);
  } catch {
    return false;
  } finally {
    if (fd !== undefined) closeSync(fd);
  }
}

/**
 * True when `bin` starts the Stackra CLI.
 *
 * @param bin - the absolute path of a `node_modules/.bin` entry.
 * @param selfRoot - this CLI's own package folder, when known (`ownPackageRoot`); a file inside it is the CLI.
 * @example
 * isStackraBin("/app/node_modules/.bin/Stackra"); // true: the name in any case
 * isStackraBin("/app/node_modules/.bin/oxfmt"); // false
 */
export function isStackraBin(bin: string, selfRoot?: string): boolean {
  // `.cmd` and `.ps1` are the Windows shims of the same bin.
  if (
    basename(bin)
      .toLowerCase()
      .replace(/\.(cmd|ps1|exe)$/u, "") === "stackra"
  )
    return true;
  const target = real(bin);
  if (CLI_FOLDER.test(target)) return true;
  if (selfRoot !== undefined && isInside(target, real(selfRoot))) return true;
  if (sameFile(bin, join(dirname(bin), "stackra"))) return true;
  return shimStartsCli(bin);
}
