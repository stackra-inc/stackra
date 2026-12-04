/**
 * Stackra file contract:
 * Purpose: `filesUnder`, every file under a folder, relative to it, `/`-separated and sorted, with dot entries
 *          (`.DS_Store`, a site's cache folders) skipped. The docs-site run lists a docs app's `src/`, a docs member's
 *          `content/` and the generated `.stackra/site/` with it, and gen's leftover cleanup its service-runtime folder.
 *          Each entry is checked with `lstat`: only a real folder is walked, so a link to a folder is listed as one
 *          entry and never followed (no loop, no walk outside the tree), and a broken link is listed, never a crash;
 *          the caller decides what a non-regular entry means (the cleanup keeps it, plan item V2).
 * Boundary: reads the file tree only; an absent folder lists nothing.
 * Runtime: node
 * Governing contract: ADR 0002 (2026-10-27 amendment); ADR 0514 (amendment of 2026-11-09); plan item V2.
 */
import { existsSync, lstatSync, readdirSync } from "node:fs";
import { join, relative } from "node:path";

/**
 * The files under `folder`.
 *
 * @param folder - the folder to list.
 * @param base - the folder the paths are relative to; `folder` itself by default.
 * @example
 * filesUnder("/repo/docs/content"); // ["assets/logo.svg", "guides/setup.mdx", "index.mdx", "meta.json"]
 */
export function filesUnder(folder: string, base = folder): string[] {
  if (!existsSync(folder)) return [];
  return (
    readdirSync(folder, { withFileTypes: true })
      .filter((entry) => !entry.name.startsWith("."))
      .flatMap((entry) =>
        // `lstat`, not the entry's cached type or `stat`: a link to a folder is not walked into.
        lstatSync(join(folder, entry.name)).isDirectory()
          ? filesUnder(join(folder, entry.name), base)
          : [relative(base, join(folder, entry.name)).split("\\").join("/")],
      )
      // oxlint-disable-next-line unicorn/no-array-sort -- sorts an array built here, which nothing else holds; toSorted is ES2023 and the base lib is ES2022
      .sort()
  );
}
