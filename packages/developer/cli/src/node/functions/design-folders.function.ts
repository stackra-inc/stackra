/**
 * Stackra file contract:
 * Purpose: `designFolders(root)`, the folders the `design` phase hands the board checker: every `boards/` and
 *          `screens/` folder under the app's `apps/` and `services/` (and a `boards/` folder at the root), as
 *          repository-relative paths in a stable order. A board is the design of a screen (the stackra-board skill);
 *          a `screens/` folder is where an app keeps the screens built from them.
 * Boundary: reads the folder tree only, never follows a symbolic link, and never walks dependencies or generated
 *           output. A folder is listed whole; the checker reads its `.ts` and `.tsx` files itself.
 * Runtime: node
 * Governing contract: ADR 0282 (decision 3); STA-3633 (design_check with zero findings on every board and screen).
 */
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";

/** The folder names the checker runs over. */
const DESIGN_FOLDERS = new Set(["boards", "screens"]);

/** Folders never walked: dependencies, generated and built output, caches and tests. */
const SKIPPED = new Set([
  "node_modules",
  "dist",
  "build",
  "coverage",
  ".stackra",
  ".turbo",
  ".expo",
  ".wrangler",
  "__tests__",
]);

/**
 * The design folders of the app at `root`.
 *
 * @param root - the workspace root.
 * @example
 * designFolders("/work/acme"); // ["apps/web/boards", "apps/web/src/screens"]
 */
export function designFolders(root: string): string[] {
  const found: string[] = [];
  const walk = (relative: string): void => {
    for (const entry of readdirSync(join(root, relative), { withFileTypes: true })) {
      if (!entry.isDirectory() || SKIPPED.has(entry.name)) continue;
      const path = `${relative}/${entry.name}`;
      // A design folder is checked whole, so nothing below it is listed again.
      if (DESIGN_FOLDERS.has(entry.name)) found.push(path);
      else walk(path);
    }
  };
  for (const folder of ["apps", "services"]) if (existsSync(join(root, folder))) walk(folder);
  if (existsSync(join(root, "boards"))) found.push("boards");
  // oxlint-disable-next-line unicorn/no-array-sort -- sorts an array built here, which nothing else holds; toSorted is ES2023 and the base lib is ES2022
  return found.sort();
}
