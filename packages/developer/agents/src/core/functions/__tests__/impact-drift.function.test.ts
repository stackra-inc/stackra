/**
 * Stackra file contract:
 * Purpose: unit tests of `impactDrift`: a changed member no Impact names, a ticked task whose path is gone, and a Done spec's untouched docs.
 * Boundary: test only; pure inputs.
 * Runtime: node (vitest)
 * Governing contract: ADR 0120; STA-348; ADR 0022 (test placement); STA-2941.
 */
import { describe, expect, it } from "@stackra/testing";

import { impactDrift } from "#core/functions/impact-drift.function";

const spec =
  "**Status**: Done\n\n## Impact\n\n- **Packages touched**: packages/developer/agents\n- **Docs to update**: apps/docs/src/docs/agents/index.mdx\n";

describe("impactDrift", () => {
  it("names every drift", () => {
    expect(
      impactDrift({
        spec,
        tasks: "- [x] T001 in `packages/developer/agents/src/gone.ts` — covers: AC-001\n",
        changed: ["packages/developer/agents/src/a.ts", "packages/developer/cli/src/b.ts"],
        exists: (p) => !p.endsWith("gone.ts"),
      }),
    ).toEqual([
      "the diff changes `packages/developer/cli`, which no spec in the diff names in its Impact",
      "T001 is ticked, but its path `packages/developer/agents/src/gone.ts` does not exist",
      "status done, but Impact's doc `apps/docs/src/docs/agents/index.mdx` is not touched by this diff",
    ]);
  });

  it("accepts a member another spec of the diff names", () => {
    expect(
      impactDrift({
        spec: spec.replace("Done", "Implementing"),
        changed: ["packages/developer/cli/src/b.ts"],
        named: new Set(["packages/developer/cli"]),
      }),
    ).toEqual([]);
  });
});
