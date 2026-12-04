/**
 * Stackra file contract:
 * Purpose: `isInside(path, folder)`, whether `path` is `folder` itself or sits below it, compared as written (the
 *          callers pass real paths when links matter). The launcher uses it to keep an app's `bin` inside its
 *          package, and `isStackraBin` to spot a tool that is a file of the CLI's own package.
 * Boundary: pure; never touches the file system.
 * Runtime: node
 * Governing contract: front-door review of 2026-12-04 (M1, M2).
 */
import { isAbsolute, relative } from "node:path";

/**
 * True when `path` is `folder` or below it.
 *
 * @param path - an absolute path.
 * @param folder - an absolute folder.
 * @example
 * isInside("/app/node_modules/@stackra/cli/dist/stackra.mjs", "/app/node_modules/@stackra/cli"); // true
 * isInside("/app/evil.js", "/app/node_modules/@stackra/cli"); // false
 */
export function isInside(path: string, folder: string): boolean {
  const way = relative(folder, path);
  // `..` first means the path climbs out; an absolute answer means another drive on Windows.
  return way === "" || (!way.startsWith("..") && !isAbsolute(way));
}
