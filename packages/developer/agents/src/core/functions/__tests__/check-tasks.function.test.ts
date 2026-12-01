/**
 * Stackra file contract:
 * Purpose: unit tests of `checkTasks`: ids covered by spec or plan, known routes, real dependencies, no cycle, every FR covered, checkpoints and [P] waves.
 * Boundary: test only; pure inputs.
 * Runtime: node (vitest)
 * Governing contract: ADR 0502; ADR 0022 (test placement); STA-2941.
 */
import { describe, expect, it } from "@stackra/testing";

import { SPEC_RULE_SETS } from "#core/constants/spec-rule-sets.constant";
import { checkTasks } from "#core/functions/check-tasks.function";

const spec = "- **FR-001**: THE api SHALL list.\n- **FR-002**: THE api SHALL page.\n";
const rules = SPEC_RULE_SETS.stackra;

describe("checkTasks", () => {
  it("passes tasks that cover every FR with known routes", () => {
    const tasks =
      "- [ ] T001 list in `a.ts` — covers: FR-001 — route: spec-task\n- [ ] T002 page in `b.ts` — covers: FR-002 — route: spec-task — deps: T001\n";
    expect(checkTasks(tasks, { spec, known: new Set(["spec-task"]), rules })).toEqual([]);
  });

  it("names every broken task rule", () => {
    const tasks = [
      "- [ ] T001 a — covers: FR-009 — route: other",
      "- [ ] T001 b — route: spec-task — deps: T002",
      "- [ ] T002 c — covers: FR-001 — deps: T001",
    ].join("\n");
    const problems = checkTasks(tasks, { spec, known: new Set(["spec-task"]), rules });
    expect(problems).toEqual(
      expect.arrayContaining([
        "tasks.md:2: T001 repeats line 1",
        "tasks.md:1: T001 covers FR-009, which spec.md and plan.md do not define",
        "tasks.md:1: T001 route `other` is not a task type in .agents/routing.yaml",
        "tasks.md:2: T001 has no `covers:`",
        "tasks.md:3: T002 has no `route:`",
        "tasks.md: FR-002 is covered by no task",
      ]),
    );
    expect(problems.some((p) => p.startsWith("tasks.md: dependency cycle"))).toBe(true);
  });

  it("refuses a file without task lines and lets the neutral rules skip routes", () => {
    expect(checkTasks("nothing", { rules })).toEqual(["tasks.md: no `- [ ] T###` task lines"]);
    expect(
      checkTasks("- [ ] T001 a — covers: FR-001\n- [ ] T002 b — covers: FR-002", {
        spec,
        rules: SPEC_RULE_SETS.neutral,
      }),
    ).toEqual([]);
  });

  it("holds a checkpoint to its own rules and [P] tasks to separate files", () => {
    const tasks = [
      "## Phase 1",
      "- [ ] T001 [P] a in `x.ts` — covers: FR-001 — route: spec-task",
      "- [ ] T002 [P] b in `x.ts` — covers: FR-002 — route: spec-task",
      "- [ ] T003 Checkpoint: — covers: FR-001",
      "- [ ] T004 c in `y.ts` — covers: FR-001 — route: spec-task",
    ].join("\n");
    const problems = checkTasks(tasks, { spec, known: new Set(["spec-task"]), rules });
    expect(problems).toContain("tasks.md: [P] tasks T001 and T002 share `x.ts` in one wave");
    expect(problems.some((p) => p.includes("T003 is a checkpoint"))).toBe(true);
  });
});
