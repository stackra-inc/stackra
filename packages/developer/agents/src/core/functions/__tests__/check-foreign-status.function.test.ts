/**
 * Stackra file contract:
 * Purpose: unit tests of `checkForeignStatus`: another spec's Status moves only with a Refs naming it; the own and a new spec are exempt.
 * Boundary: test only; pure inputs.
 * Runtime: node (vitest)
 * Governing contract: ADR 0502; ADR 0120; ADR 0022 (test placement); STA-2941.
 */
import { describe, expect, it } from "@stackra/testing";

import { checkForeignStatus } from "#core/functions/check-foreign-status.function";
import { keyScheme } from "#core/functions/key-scheme.function";

const keys = keyScheme({
  kind: "linear",
  team: "STA",
  branchPrefix: "figentra",
  otherBranchPrefixes: ["delegate"],
});
const base = {
  folder: "sta-9-other",
  before: "**Status**: Planned",
  after: "**Status**: Done",
  keys,
};

describe("checkForeignStatus", () => {
  it("refuses a moved status without its Refs", () => {
    expect(
      checkForeignStatus({ ...base, branch: "figentra/sta-1-x", commits: ["fix: y"] }),
    ).toEqual([
      "sta-9-other: this PR changes another spec's Status line (`**Status**: Planned` → `**Status**: Done`), but no commit has `Refs: STA-9`",
    ]);
  });

  it("accepts a Refs, the own spec, a new spec and an unchanged status", () => {
    expect(
      checkForeignStatus({
        ...base,
        branch: "figentra/sta-1-x",
        commits: ["fix: y\n\nRefs: STA-9"],
      }),
    ).toEqual([]);
    expect(checkForeignStatus({ ...base, branch: "figentra/sta-9-other", commits: [] })).toEqual(
      [],
    );
    expect(
      checkForeignStatus({ ...base, before: "", branch: "figentra/sta-1-x", commits: [] }),
    ).toEqual([]);
    expect(
      checkForeignStatus({ ...base, after: base.before, branch: "figentra/sta-1-x", commits: [] }),
    ).toEqual([]);
  });
});
