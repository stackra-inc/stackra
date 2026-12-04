/**
 * Stackra file contract:
 * Purpose: `refuseLinks(root, paths, out)`, how `stackra agents sync` keeps every write inside the repository: before
 *          it writes under `.claude/`, `.agents/` or `.agents/hooks/`, or writes `.claude/settings.json` or the guard,
 *          it checks each of those paths with `lstat` (which does not follow a link). A symbolic link at any of them,
 *          dangling or not, is a conflict, reported once however many steps meet it, and the caller writes nothing
 *          through it: a linked `.claude/settings.json` could otherwise rewrite a user-level settings file, and a
 *          linked `.agents/hooks/` could send the guard anywhere.
 * Boundary: reads link metadata only; appends to `out.conflict`.
 * Runtime: node
 * Governing contract: Stackra ADR 0293 (the agent permission tiers); loop 1 step 6 (STA-3268, review finding M2).
 */
import { lstatSync } from "node:fs";
import { join } from "node:path";

import type { AgentProjection } from "#core/types/agent-projection.type";

/** Whether `path` is a symbolic link, dangling or not; a missing path is not one. */
const isLink = (path: string): boolean => {
  try {
    return lstatSync(path).isSymbolicLink();
  } catch {
    return false;
  }
};

/**
 * Reports the first of `paths` that is a symbolic link as a conflict (once per run) and says whether one was found.
 *
 * @param root - the repository's root.
 * @param paths - repository-relative paths, outermost first, that a write would pass through or land on.
 * @param out - the run's record; the conflict is appended unless the same line is already there.
 * @returns true when a link was found: the caller must write nothing at or under it.
 * @example
 * if (refuseLinks(root, [".agents", ".agents/hooks", ".agents/hooks/guard.mjs"], out)) return;
 */
export function refuseLinks(root: string, paths: readonly string[], out: AgentProjection): boolean {
  const linked = paths.find((path) => isLink(join(root, path)));
  if (linked === undefined) return false;
  const line = `${linked}: a symbolic link; stackra agents sync writes nothing through a link (make it a real file or folder)`;
  if (!out.conflict.includes(line)) out.conflict.push(line);
  return true;
}
