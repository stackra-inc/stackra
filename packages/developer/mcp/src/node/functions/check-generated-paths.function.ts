/**
 * Stackra file contract:
 * Purpose: `checkGeneratedPaths(memberRoot, files)`, the check every planned file passes before the first write: its
 *          path is relative, has no `..` or empty segment, and stays inside the member; no folder on the way is a
 *          symbolic link or a file (`path_escape`); and no file to create exists already, as a file, a folder or a
 *          dangling link (`file_exists`, every one named). A file to update must be a real file (never a link) whose
 *          text is still the one the plan read (`file_changed`). Kept files are not checked: they are never written.
 * Boundary: reads link status only and writes nothing, so a refused call leaves the repository as it was.
 * Runtime: node
 * Governing contract: STA-3294 question 7 (a realpath check, no symlink writes, refuse to overwrite existing files).
 */
import { lstatSync, readFileSync } from "node:fs";
import { isAbsolute, join } from "node:path";

import { parentFolders } from "#node/functions/parent-folders.function";
import type { GeneratedFile } from "#node/types/generated-file.type";
import type { GeneratorRefusal } from "#node/types/generator-refusal.type";

/**
 * The refusal, or undefined when every file may be written.
 *
 * @param memberRoot - the member's real root.
 * @param files - the plan.
 * @example
 * checkGeneratedPaths("/repo/services/example", plan.files); // undefined
 */
export function checkGeneratedPaths(
  memberRoot: string,
  files: readonly GeneratedFile[],
): GeneratorRefusal | undefined {
  const existing: string[] = [];
  for (const file of files) {
    if (file.status === "keep") continue;
    const segments = file.path.split("/");
    if (
      isAbsolute(file.path) ||
      segments.some((part) => part === "" || part === "." || part === "..")
    )
      return {
        code: "path_escape",
        message: `${file.path} is not a plain path inside the member.`,
        fix: "Use names the generator accepts; a path never leaves the member.",
      };
    for (const { name: folder, at } of parentFolders(memberRoot, file.path)) {
      const stats = lstatSync(at, { throwIfNoEntry: false });
      if (stats === undefined) break;
      if (stats.isSymbolicLink() || !stats.isDirectory())
        return {
          code: "path_escape",
          message: `${file.path} would be written through ${folder}, which is ${stats.isSymbolicLink() ? "a symbolic link" : "not a folder"}.`,
          fix: "Replace the link or file with a real folder, or choose another name.",
        };
    }
    const leaf = lstatSync(join(memberRoot, file.path), { throwIfNoEntry: false });
    if (file.status === "create") {
      if (leaf !== undefined) existing.push(file.path);
      continue;
    }
    // An update replaces a real file, and only the text the plan read: never a link, never a file changed since.
    if (leaf === undefined || leaf.isSymbolicLink() || !leaf.isFile())
      return {
        code: "path_escape",
        message: `${file.path} is not a real file inside the member, so it is never updated.`,
        fix: "Replace the link with the file itself, then call again.",
      };
    if (readFileSync(join(memberRoot, file.path), "utf8") !== file.previous)
      return {
        code: "file_changed",
        message: `${file.path} changed while the call was planned.`,
        fix: "Call again.",
      };
  }
  if (existing.length === 0) return undefined;
  return {
    code: "file_exists",
    message: `Already there, never overwritten: ${existing.join(", ")}.`,
    fix: "Choose another name, or edit the existing file by hand.",
  };
}
