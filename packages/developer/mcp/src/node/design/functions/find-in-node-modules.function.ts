/**
 * Stackra file contract:
 * Purpose: `findInNodeModules(root, relative)`, the first `<folder>/node_modules/<relative>` found from `root` up to
 *          the file-system root, as Node looks a package up: how the board check finds the project's compiler and the
 *          installed `@stackra/ui` (a workspace hoists node_modules).
 * Boundary: reads the file system (existence only).
 * Runtime: node
 * Governing contract: STA-3660.
 */
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";

/**
 * The nearest `node_modules/<relative>`.
 *
 * @param root - the folder to start from.
 * @param relative - the path inside `node_modules`, such as `.bin/tsc`.
 * @example
 * findInNodeModules("/work/app/web", ".bin/tsc"); // "/work/app/node_modules/.bin/tsc"
 */
export function findInNodeModules(root: string, relative: string): string | undefined {
  for (let dir = root; ; dir = dirname(dir)) {
    const path = join(dir, "node_modules", relative);
    if (existsSync(path)) return path;
    if (dirname(dir) === dir) return undefined;
  }
}
