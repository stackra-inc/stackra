/**
 * Stackra file contract:
 * Purpose: `parentFolders(memberRoot, path)`, the folders a file inside the member is written through, outermost
 *          first: each one's name and absolute path, the walk `checkGeneratedPaths` checks for links and
 *          `writeGeneratedFiles` creates one level at a time.
 * Boundary: pure; the caller has refused any path with an empty, `.` or `..` segment.
 * Runtime: node
 * Governing contract: STA-3294 question 7 (no symlink writes).
 */
import { join } from "node:path";

/**
 * Lists the folders on the way to `path`, outermost first.
 *
 * @param memberRoot - the member's real root.
 * @param path - the file's `/`-separated path inside the member.
 * @example
 * parentFolders("/m", "src/a.ts"); // [{ name: "src", at: "/m/src" }]
 */
export function parentFolders(
  memberRoot: string,
  path: string,
): { readonly name: string; readonly at: string }[] {
  const names = path.split("/").slice(0, -1);
  return names.map((name, index) => ({ name, at: join(memberRoot, ...names.slice(0, index + 1)) }));
}
