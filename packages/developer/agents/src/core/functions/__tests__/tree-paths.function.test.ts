/**
 * Stackra file contract:
 * Purpose: unit tests of `treePaths`: a folder tree's entries joined to their parents; scopeDrift and outsideTrees match task paths against the changes and the trees.
 * Boundary: test only; pure inputs.
 * Runtime: node (vitest)
 * Governing contract: STA-1945 (FR-27, FR-30); ADR 0022 (test placement); STA-2941.
 */
import { describe, expect, it } from "@stackra/testing";

import { outsideTrees } from "#core/functions/outside-trees.function";
import { parseTasks } from "#core/functions/parse-tasks.function";
import { scopeDrift } from "#core/functions/scope-drift.function";
import { treePaths } from "#core/functions/tree-paths.function";

describe("treePaths", () => {
  it("joins each entry to its parents in both tree styles", () => {
    expect(treePaths(["src/", "├── a.ts", "└── lib/", "    └── b.ts", "…"])).toEqual([
      "src",
      "src/a.ts",
      "src/lib",
      "src/lib/b.ts",
    ]);
    expect(treePaths(["docs/", "|-- x.md"])).toEqual(["docs", "docs/x.md"]);
  });
});

describe("scopeDrift and outsideTrees", () => {
  const tasks = parseTasks(
    "- [ ] T001 in `src/a.ts`, `lib/` and `fflow/gate` — covers: AC-1\n- [ ] ~~T002~~ `gone.ts`\n",
  );

  it("drifts only changes no live task names", () => {
    expect(scopeDrift(["src/a.ts", "lib/x/y.ts", "gone.ts", ".changeset/x.md"], tasks)).toEqual([
      "gone.ts",
    ]);
  });

  it("names task paths no tree entry holds", () => {
    expect(outsideTrees(tasks, ["src/*.ts", "lib/"])).toEqual(["fflow/gate"]);
    expect(outsideTrees(tasks, ["src/{a,b}.ts", "lib/", "fflow/**"])).toEqual([]);
  });
});
