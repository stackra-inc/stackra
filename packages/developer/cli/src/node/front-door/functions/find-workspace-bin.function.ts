/**
 * Stackra file contract:
 * Purpose: `findWorkspaceBin(tool, cwd)`, the installed copy of a workspace tool: the first `node_modules/.bin/<tool>`
 *          from `cwd` up to the workspace root around it, so a member's own pin wins over the root's, and nothing
 *          above the app (a global install, another checkout) is ever picked.
 * Boundary: reads the file system only (existence checks); never resolves `PATH`.
 * Runtime: node
 * Governing contract: amendment 2026-12-04 item A45 (rule 1: `stackra x <tool>` runs any pinned tool); ADR 0295
 *                     decision 5 (the app's pinned tools).
 */
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";

import { workspaceRoot } from "#node/functions/workspace-root.function";

/**
 * The absolute path of `tool` in the app around `cwd`, or undefined when the app has not installed it.
 *
 * @param tool - a bin name (`oxfmt`, `tsc`); the caller has checked it is a plain name.
 * @param cwd - where the search starts.
 * @example
 * findWorkspaceBin("oxfmt", "/app/services/api"); // "/app/node_modules/.bin/oxfmt"
 */
export function findWorkspaceBin(tool: string, cwd: string): string | undefined {
  const root = workspaceRoot(cwd);
  for (let folder = cwd; ; folder = dirname(folder)) {
    const candidate = join(folder, "node_modules", ".bin", tool);
    if (existsSync(candidate)) return candidate;
    // Stop at the workspace root (or the file system root when `cwd` is in no workspace).
    if (folder === root || dirname(folder) === folder) return undefined;
  }
}
