/**
 * Stackra file contract:
 * Purpose: unit tests of `traceMatrix`: FRs, Ps and ACs with their tasks and @covers tests (an FR through a tested P), SCs with their method, and the done rules of traceProblems.
 * Boundary: test only; pure inputs.
 * Runtime: node (vitest)
 * Governing contract: ADR 0120; ADR 0502; STA-348; ADR 0022 (test placement); STA-2941.
 */
import { describe, expect, it } from "@stackra/testing";

import { keyScheme } from "#core/functions/key-scheme.function";
import { traceMatrix } from "#core/functions/trace-matrix.function";
import { traceProblems } from "#core/functions/trace-problems.function";

const keys = keyScheme({ kind: "linear", team: "STA" });
const spec = [
  "- **FR-001**: THE api SHALL list.",
  "- **FR-002**: THE api SHALL page.",
  "- **SC-001**: lists load — verified by: e2e",
  "- **SC-002**: pages load",
  "- **AC-001**: WHEN asked THE api SHALL list.",
].join("\n");
const plan = "- **P-001**: paging is stable. Validates: FR-002\n";
const tasks = "- [x] T001 list — covers: FR-001, AC-001\n- [ ] T002 page — covers: FR-002, P-001\n";
const tests = "// @covers sta-1:FR-001 sta-1:P-001\n";

describe("traceMatrix", () => {
  it("traces every id to its tasks and tests", () => {
    const t = traceMatrix({ folder: "sta-1-list", spec, plan, tasks, tests, keys });
    expect(t.key).toBe("sta-1");
    expect(t.frs).toEqual([
      { id: "FR-001", tasks: ["T001"], tested: true, via: [] },
      { id: "FR-002", tasks: ["T002"], tested: false, via: ["P-001"] },
    ]);
    expect(t.ps).toEqual([{ id: "P-001", tasks: ["T002"], tested: true }]);
    expect(t.scs).toEqual([
      { id: "SC-001", method: "e2e" },
      { id: "SC-002", method: undefined },
    ]);
    expect(t.acs).toEqual([{ id: "AC-001", tasks: ["T001"], tested: false }]);
    expect(t.tasks).toEqual([
      { id: "T001", done: true },
      { id: "T002", done: false },
    ]);
  });

  it("reports the untested ACs and SCs without a method", () => {
    expect(
      traceProblems(traceMatrix({ folder: "sta-1-list", spec, plan, tasks, tests, keys })),
    ).toEqual([
      "AC-001 has no test carrying `@covers sta-1:AC-001` (ADR 0502)",
      'SC-002 names no verification method ("— verified by: unit|e2e|k6|manual")',
    ]);
  });

  it("reports an FR and a P without a test", () => {
    expect(traceProblems(traceMatrix({ folder: "sta-1-list", spec, plan, tasks, keys }))).toEqual(
      expect.arrayContaining([
        "FR-001 has no test carrying `@covers sta-1:FR-001` (directly or via a P-###)",
        "P-001 has no test carrying `@covers sta-1:P-001`",
      ]),
    );
  });
});
