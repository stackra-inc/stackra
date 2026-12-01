/**
 * Stackra file contract:
 * Purpose: `scopeDrift(changed, tasks)`, the changed files that no live task names (a named folder ending in `/`
 *          holds everything under it); tests, changesets and lockfiles (`SCOPE_ALLOWED_PATH`) never drift.
 * Boundary: pure; task paths are matched literally (no globs), as the tasks template asks.
 * Runtime: isomorphic
 * Governing contract: STA-1945 (FR-30, AC-32); STA-2941 (ported from Figentra Flow 0.11.0).
 */
import { SCOPE_ALLOWED_PATH } from "#core/constants/scope-allowed-path.constant";
import type { ParsedTask } from "#core/types/parsed-task.type";

/**
 * The drifted files.
 *
 * @param changed - the diff's paths.
 * @param tasks - the spec's parsed tasks.
 * @returns the changed paths no task names.
 * @example
 * scopeDrift(["src/a.ts", "src/b.ts"], parseTasks("- [ ] T001 `src/a.ts` covers: AC-1")); // ["src/b.ts"]
 */
export function scopeDrift(changed: readonly string[], tasks: readonly ParsedTask[]): string[] {
  const named = tasks.filter((t) => !t.struck).flatMap((t) => t.paths);
  return changed.filter(
    (f) =>
      !SCOPE_ALLOWED_PATH.test(f) &&
      !named.some((p) => p === f || (p.endsWith("/") && f.startsWith(p))),
  );
}
