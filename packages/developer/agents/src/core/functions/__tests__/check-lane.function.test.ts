/**
 * Stackra file contract:
 * Purpose: unit tests of `checkLane`: feat commits reach a spec through the branch or Refs keys; other commits need none.
 * Boundary: test only; pure inputs.
 * Runtime: node (vitest)
 * Governing contract: ADR 0502; ADR 0120; ADR 0022 (test placement); STA-2941.
 */
import { describe, expect, it } from "@stackra/testing";

import { checkLane } from "#core/functions/check-lane.function";
import { keyScheme } from "#core/functions/key-scheme.function";

const keys = keyScheme({
  kind: "linear",
  team: "STA",
  branchPrefix: "figentra",
  otherBranchPrefixes: ["delegate"],
});

describe("checkLane", () => {
  it("passes when a key reaches a spec or a task, or no commit is feat", () => {
    const specKeys = new Set(["sta-1"]);
    expect(
      checkLane({ commits: ["feat: x"], branch: "figentra/sta-1-x", specKeys, scheme: keys }),
    ).toEqual([]);
    expect(
      checkLane({
        commits: ["feat: x\n\nRefs: STA-9"],
        branch: "",
        specKeys: new Set(),
        taskKeys: new Set(["sta-9"]),
        scheme: keys,
      }),
    ).toEqual([]);
    expect(
      checkLane({ commits: ["fix: x"], branch: "", specKeys: new Set(), scheme: keys }),
    ).toEqual([]);
  });

  it("refuses feat commits that reach no spec", () => {
    expect(
      checkLane({
        commits: ["feat(cli): x"],
        branch: "figentra/sta-2-x",
        specKeys: new Set(),
        scheme: keys,
      }),
    ).toEqual([
      "lane: 1 feat commit(s), but neither the branch nor their Refs keys (STA-2) reach a spec in .agents/specs — new behaviour takes the lite or full lane; use chore/fix/docs for the others",
    ]);
  });
});
