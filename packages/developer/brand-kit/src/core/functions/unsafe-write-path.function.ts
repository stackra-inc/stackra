/**
 * Stackra file contract:
 * Purpose: `unsafeWritePath(root, path)`, why the app asset kit must not write the repository-relative `path` under
 *          `root`, or `undefined` when it may: a committed symlink anywhere on the way (the README, `.github/assets/app`,
 *          a parent folder, `.stackra/brand/app`) would send the write outside the app, for example appending the slot
 *          block to another file.
 * Boundary: reads link metadata only (`lstat` of each existing component); never follows a link, never writes.
 *           Known limit: the check runs before the write, so a concurrent local writer could swap a component in
 *           between (a CI checkout has none); folders inside the git-ignored output folder are not checked.
 * Runtime: node
 * Governing contract: ADR 0441 (as amended: the app asset kit, decision D3).
 */
import { existsSync, lstatSync } from "node:fs";
import { join } from "node:path";

/**
 * The reason a write to `path` is refused, or `undefined`.
 *
 * @example
 * unsafeWritePath("/repo", "assets/brand/README.md"); // undefined, or "assets/brand/README.md is a symlink; …"
 */
export function unsafeWritePath(root: string, path: string): string | undefined {
  const parts = path.split("/");
  for (let index = 1; index <= parts.length; index += 1) {
    const prefix = parts.slice(0, index).join("/");
    const full = join(root, prefix);
    // A component that does not exist yet is created by the kit itself, inside the root.
    if (!existsSync(full) && !isDanglingLink(full)) return undefined;
    if (lstatSync(full).isSymbolicLink())
      return `${prefix} is a symlink; the asset kit writes only real files inside the app (remove the link)`;
  }
  return undefined;
}

/** True when `full` is a link whose target is missing (`existsSync` follows links, so it says false). */
function isDanglingLink(full: string): boolean {
  try {
    return lstatSync(full).isSymbolicLink();
  } catch {
    return false;
  }
}
