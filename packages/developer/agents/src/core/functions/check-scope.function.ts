/**
 * Stackra file contract:
 * Purpose: `checkScope(spec, tasks, changed, specsDir)`, FR-30: the files a PR changes that no task of its spec names
 *          (the specs folder aside); failures on a big spec, warnings on the others. A spec without a tier, a trivial
 *          one, or one not yet tasked has nothing to drift from.
 * Boundary: pure.
 * Runtime: isomorphic
 * Governing contract: STA-1945 (FR-30, AC-32); STA-2941 (ported from Figentra Flow 0.11.0).
 */
import { DEFAULT_SPECS_DIR } from "#core/constants/default-specs-dir.constant";
import { parseTasks } from "#core/functions/parse-tasks.function";
import { scopeDrift } from "#core/functions/scope-drift.function";
import { tierOf } from "#core/functions/tier-of.function";
import type { Checked } from "#core/types/checked.type";

/**
 * The scope drift of a pull request against its spec.
 *
 * @param spec - spec.md's text.
 * @param tasks - tasks.md's text (a small spec keeps its tasks in spec.md).
 * @param changed - the PR's changed paths.
 * @param specsDir - the specs folder.
 * @returns failures for a big spec, warnings otherwise.
 * @example
 * checkScope(spec, tasks, ["src/other.ts"]).warnings; // ["scope drift: `src/other.ts` is named by no task …"]
 */
export function checkScope(
  spec: string,
  tasks: string,
  changed: readonly string[],
  specsDir: string = DEFAULT_SPECS_DIR,
): Checked {
  const tier = tierOf(spec);
  const parsed = parseTasks(tier === "small" ? spec : tasks);
  if (tier === undefined || tier === "trivial" || parsed.length === 0)
    return { problems: [], warnings: [] };
  const drift = scopeDrift(
    changed.filter((f) => !f.startsWith(`${specsDir}/`)),
    parsed,
  ).map((f) => `scope drift: \`${f}\` is named by no task (amend the spec to add it) (FR-30)`);
  return tier === "big" ? { problems: drift, warnings: [] } : { problems: [], warnings: drift };
}
