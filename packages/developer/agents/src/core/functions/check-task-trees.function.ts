/**
 * Stackra file contract:
 * Purpose: `checkTaskTrees(spec, plan, tasks, folder, specsDir)`, FR-30: each live task names only files of the plan's
 *          folder trees (a small spec's: its `## Design`), its own spec folder, tests, changesets and lockfiles aside.
 *          Failures on a big spec, warnings on the others; a spec without a tier, a trivial one, a feature or big spec
 *          without a plan, or one last clarified before `TREE_GATES_SINCE`, is exempt.
 * Boundary: pure.
 * Runtime: isomorphic
 * Governing contract: ADR 0502; STA-1945 (FR-30); STA-2941 (ported from Figentra Flow 0.11.0).
 */
import { DEFAULT_SPECS_DIR } from "#core/constants/default-specs-dir.constant";
import { TREE_GATES_SINCE } from "#core/constants/tree-gates-since.constant";
import { clarifiedBefore } from "#core/functions/clarified-before.function";
import { historyOf } from "#core/functions/history-of.function";
import { outsideTrees } from "#core/functions/outside-trees.function";
import { parseTasks } from "#core/functions/parse-tasks.function";
import { sectionOf } from "#core/functions/section-of.function";
import { tierOf } from "#core/functions/tier-of.function";
import { treeEntries } from "#core/functions/tree-entries.function";
import type { Checked } from "#core/types/checked.type";

/**
 * The task files that no folder tree holds.
 *
 * @param spec - spec.md's text.
 * @param plan - plan.md's text (`""` when absent).
 * @param tasks - tasks.md's text (a small spec keeps its tasks in spec.md).
 * @param folder - the spec's folder name.
 * @param specsDir - the specs folder (`.agents/specs`).
 * @returns failures for a big spec, warnings otherwise.
 * @example
 * checkTaskTrees(spec, plan, tasks, "sta-12-billing"); // { problems: [], warnings: [] }
 */
export function checkTaskTrees(
  spec: string,
  plan: string,
  tasks: string,
  folder: string,
  specsDir: string = DEFAULT_SPECS_DIR,
): Checked {
  const tier = tierOf(spec);
  const small = tier === "small";
  if (
    tier === undefined ||
    tier === "trivial" ||
    (!small && !plan.trim()) ||
    clarifiedBefore(historyOf(spec), TREE_GATES_SINCE)
  )
    return { problems: [], warnings: [] };
  const design = sectionOf(spec, "Design") ?? "";
  const entries = [...treeEntries(small ? design : plan), `${specsDir}/${folder}/`];
  const found = parseTasks(small ? spec : tasks).flatMap((t) =>
    outsideTrees([t], entries).map(
      (p) =>
        `${small ? "spec.md" : "tasks.md"}:${t.line}: ${t.id} names \`${p}\`, which no folder tree of ${
          small ? "spec.md ## Design" : "plan.md"
        } holds (add it to the tree, or amend the task) (FR-30)`,
    ),
  );
  return tier === "big" ? { problems: found, warnings: [] } : { problems: [], warnings: found };
}
