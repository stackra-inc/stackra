/**
 * Stackra file contract:
 * Purpose: `outsideTrees(tasks, entries)`, the repository paths live tasks name that no folder-tree entry holds: an
 *          entry is a glob (`*`, `**`, `{a,b}`) and one ending in `/` holds everything under it; tests, changesets and
 *          lockfiles (`SCOPE_ALLOWED_PATH`) and backticked names that are not paths are never reported.
 * Boundary: pure.
 * Runtime: isomorphic
 * Governing contract: STA-1945 (FR-30); STA-2941 (ported from Figentra Flow 0.11.0).
 */
import { SCOPE_ALLOWED_PATH } from "#core/constants/scope-allowed-path.constant";
import type { ParsedTask } from "#core/types/parsed-task.type";

/** A tree entry as a pattern. */
const pattern = (entry: string): RegExp => {
  const glob = entry
    .replaceAll(/[.+?^$()|[\]\\]/g, String.raw`\$&`)
    .replaceAll(/\{([^{}]*)\}/g, (_, alts: string) => `(?:${alts.split(",").join("|")})`)
    .replaceAll(/\*\*?/g, (s) => (s === "**" ? ".*" : "[^/]*"));
  return new RegExp(`^${glob}${entry.endsWith("/") ? "" : "$"}`);
};

/** A backticked name that is a repository path: no space, glob, placeholder or call, and a folder or an extension. */
const isPath = (p: string): boolean =>
  !/[\s*<>()|:]/.test(p) && !/^[/~@]/.test(p) && /\/|\.[A-Za-z]\w*$/.test(p);

/**
 * The paths no entry holds.
 *
 * @param tasks - the parsed tasks; struck ones name nothing.
 * @param entries - the folder trees' paths (`treePaths`), plus any always-held folder.
 * @returns each named path outside the trees, once.
 * @example
 * outsideTrees(parseTasks("- [ ] T001 add `src/x.ts` covers: AC-1"), ["src/"]); // []
 */
export function outsideTrees(tasks: readonly ParsedTask[], entries: readonly string[]): string[] {
  const held = entries.map(pattern);
  const named = new Set(tasks.filter((t) => !t.struck).flatMap((t) => t.paths));
  return [...named].filter(
    (p) => isPath(p) && !SCOPE_ALLOWED_PATH.test(p) && !held.some((re) => re.test(p)),
  );
}
