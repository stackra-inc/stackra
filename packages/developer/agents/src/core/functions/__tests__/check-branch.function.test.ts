/**
 * Stackra file contract:
 * Purpose: unit tests of `checkBranch`: the tracker's branch shape, with main, HEAD and bot branches exempt.
 * Boundary: test only; pure inputs.
 * Runtime: node (vitest)
 * Governing contract: ADR 0502; ADR 0120; ADR 0022 (test placement); STA-2941.
 */
import { describe, expect, it } from "@stackra/testing";

import { checkBranch } from "#core/functions/check-branch.function";
import { keyScheme } from "#core/functions/key-scheme.function";

const keys = keyScheme({
  kind: "linear",
  team: "STA",
  branchPrefix: "figentra",
  otherBranchPrefixes: ["delegate"],
});

describe("checkBranch", () => {
  it("accepts the tracker's shape and the exempt branches", () => {
    for (const b of [
      "figentra/sta-1-x",
      "main",
      "HEAD",
      "",
      "renovate/zod-4.x",
      "changeset-release/main",
    ])
      expect(checkBranch(b, keys)).toEqual([]);
  });

  it("names a branch of another shape", () => {
    expect(checkBranch("feature/x", keys)).toEqual([
      "branch `feature/x` is not `figentra|delegate/sta-<n>-<slug>` (the tracker's branch name)",
    ]);
  });
});
