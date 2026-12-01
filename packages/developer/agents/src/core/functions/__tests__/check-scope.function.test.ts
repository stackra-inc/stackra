/**
 * Stackra file contract:
 * Purpose: unit tests of `checkScope`: a changed file no task names drifts: a failure on a big spec, a warning otherwise; tests, changesets, lockfiles and the specs folder never drift.
 * Boundary: test only; pure inputs.
 * Runtime: node (vitest)
 * Governing contract: ADR 0502; ADR 0120; ADR 0022 (test placement); STA-2941.
 */
import { describe, expect, it } from "@stackra/testing";

import { checkScope } from "#core/functions/check-scope.function";

const tasks = "- [ ] T001 a in `src/a.ts` and `docs/` — covers: AC-001\n";
const changed = [
  "src/a.ts",
  "docs/x.md",
  "src/b.ts",
  "src/__tests__/a.test.ts",
  "pnpm-lock.yaml",
  ".agents/specs/sta-1-x/spec.md",
];

describe("checkScope", () => {
  it("fails a big spec and warns a feature spec", () => {
    const drift = [
      "scope drift: `src/b.ts` is named by no task (amend the spec to add it) (FR-30)",
    ];
    expect(checkScope("**Tier**: big", tasks, changed)).toEqual({ problems: drift, warnings: [] });
    expect(checkScope("**Tier**: feature", tasks, changed)).toEqual({
      problems: [],
      warnings: drift,
    });
  });

  it("exempts a trivial spec, one without a tier and one without tasks", () => {
    const none = { problems: [], warnings: [] };
    expect(checkScope("**Tier**: trivial", tasks, changed)).toEqual(none);
    expect(checkScope("", tasks, changed)).toEqual(none);
    expect(checkScope("**Tier**: big", "", changed)).toEqual(none);
  });
});
