/**
 * Stackra file contract:
 * Purpose: `sourceFiles`, the `.ts` and `.tsx` files under a folder, sorted, for discovery's text readers.
 * Boundary: reads the file tree only; skips `node_modules`, `dist`, dot folders (`.stackra`), declaration files and any
 *           folder named in `skip` (`__tests__`), and a link that is broken or points at a folder (a link to a file is
 *           read through). Shared by `readI18nReferences` and `readAnchors`.
 * Runtime: node
 * Governing contract: ADR 0268 (R15); ADR 0490 (decision 1); STA-1298; STA-1631; plan item V2 (review M4).
 */
import { readdirSync, statSync, type Dirent } from "node:fs";
import { join } from "node:path";

/**
 * Whether `entry` is a file gen can read: a regular file, or a link whose target is one. A broken link, a link to a
 * folder and any other entry are left out, so a scan never crashes on them (review M4 of plan item V2).
 */
function readable(folder: string, entry: Dirent): boolean {
  if (entry.isFile()) return true;
  if (!entry.isSymbolicLink()) return false;
  try {
    return statSync(join(folder, entry.name)).isFile();
  } catch {
    return false;
  }
}

/**
 * The source files under `folder`, sorted by name at each level and walked depth first.
 *
 * @param folder - the folder to walk.
 * @param skip - folder names to leave out besides the tool folders.
 * @example
 * sourceFiles("apps/console", ["__tests__"]); // ["apps/console/src/main.ts", ...]
 */
export function sourceFiles(folder: string, skip: readonly string[] = []): string[] {
  return (
    readdirSync(folder, { withFileTypes: true })
      // oxlint-disable-next-line unicorn/no-array-sort -- sorts an array built here, which nothing else holds; toSorted is ES2023 and the base lib is ES2022
      .sort((left, right) => (left.name < right.name ? -1 : left.name > right.name ? 1 : 0))
      .flatMap((entry) => {
        if (entry.isDirectory())
          return entry.name.startsWith(".") ||
            entry.name === "node_modules" ||
            entry.name === "dist" ||
            skip.includes(entry.name)
            ? []
            : sourceFiles(join(folder, entry.name), skip);
        return /\.tsx?$/.test(entry.name) &&
          !entry.name.endsWith(".d.ts") &&
          readable(folder, entry)
          ? [join(folder, entry.name)]
          : [];
      })
  );
}
