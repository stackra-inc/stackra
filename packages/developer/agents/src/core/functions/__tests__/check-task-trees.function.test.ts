/**
 * Stackra file contract:
 * Purpose: unit tests of `checkTaskTrees`: each task names only files of the plan's folder trees: failures on a big spec, warnings otherwise; exempt before TREE_GATES_SINCE.
 * Boundary: test only; pure inputs.
 * Runtime: node (vitest)
 * Governing contract: ADR 0502; ADR 0120; ADR 0022 (test placement); STA-2941.
 */
import { describe, expect, it } from "@stackra/testing";

import { checkTaskTrees } from "#core/functions/check-task-trees.function";

const plan = "## Files and folders\n\n```text\nsrc/\n├── a.ts\n└── b.ts\n```\n";
const tasks = "- [ ] T001 in `src/a.ts` and `src/c.ts` — covers: AC-001\n";

describe("checkTaskTrees", () => {
  it("names a task file outside the trees", () => {
    const found = [
      "tasks.md:1: T001 names `src/c.ts`, which no folder tree of plan.md holds (add it to the tree, or amend the task) (FR-30)",
    ];
    expect(checkTaskTrees("**Tier**: big", plan, tasks, "sta-1-x")).toEqual({
      problems: found,
      warnings: [],
    });
    expect(checkTaskTrees("**Tier**: feature", plan, tasks, "sta-1-x")).toEqual({
      problems: [],
      warnings: found,
    });
  });

  it("holds the spec folder itself and exempts older or untiered specs", () => {
    const own = "- [ ] T001 in `.agents/specs/sta-1-x/spec.md` — covers: AC-001\n";
    expect(checkTaskTrees("**Tier**: big", plan, own, "sta-1-x").problems).toEqual([]);
    const old = "**Tier**: big\n## Status history\n- 2026-11-01 → Clarified\n";
    expect(checkTaskTrees(old, plan, tasks, "sta-1-x").problems).toEqual([]);
    expect(checkTaskTrees("", plan, tasks, "sta-1-x").problems).toEqual([]);
  });
});
