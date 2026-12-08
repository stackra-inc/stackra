/**
 * Stackra file contract:
 * Purpose: `parseFolderListing(output)`, the `SandboxFileEntry` list of the output of `LIST_FOLDER_SCRIPT`, sorted by
 *          path, with each path normalised (no `//` from a folder given with a trailing slash).
 * Boundary: pure. A line it cannot read is skipped, never guessed at.
 * Runtime: isomorphic
 * Governing contract: ADR 0543 (decision 2: files).
 */
import type { SandboxFileEntry } from "#contracts/index";

/**
 * The entries `output` lists.
 *
 * @example
 * parseFolderListing("f\t2\t/workspace/a.txt\nd\t0\t/workspace/src\n");
 * // [{ path: "/workspace/a.txt", kind: "file", size: 2 }, { path: "/workspace/src", kind: "directory", size: 0 }]
 */
export function parseFolderListing(output: string): SandboxFileEntry[] {
  const entries: SandboxFileEntry[] = [];
  for (const line of output.split("\n")) {
    const [kind, size, ...rest] = line.split("\t");
    const path = rest.join("\t").replaceAll(/\/{2,}/g, "/");
    if ((kind !== "d" && kind !== "f") || path === "") continue;
    entries.push({
      path,
      kind: kind === "d" ? "directory" : "file",
      size: kind === "d" ? 0 : Number(size) || 0,
    });
  }
  // oxlint-disable-next-line unicorn/no-array-sort -- sorts an array built here, which nothing else holds; toSorted is ES2023 and the base lib is ES2022
  return entries.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
}
