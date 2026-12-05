/**
 * Stackra file contract:
 * Purpose: `readMemberText(file)`, the text of a file a planner reads inside the member (a model, a permissions class,
 *          the member config), or `undefined` when it is missing, and the string `"link"` when it is a symbolic link:
 *          a planner never reads or keeps a file through a link.
 * Boundary: reads one file.
 * Runtime: node
 * Governing contract: STA-3294 question 7 (no symlink writes).
 */
import { lstatSync, readFileSync } from "node:fs";

/**
 * The file's text, `undefined` or `"link"`.
 *
 * @param file - the absolute path.
 * @example
 * readMemberText("/repo/services/example/stackra.config.ts"); // "import { ApiArea, defineService } …"
 */
export function readMemberText(file: string): string | undefined {
  const stats = lstatSync(file, { throwIfNoEntry: false });
  if (stats === undefined) return undefined;
  if (stats.isSymbolicLink()) return "link";
  return stats.isFile() ? readFileSync(file, "utf8") : undefined;
}
