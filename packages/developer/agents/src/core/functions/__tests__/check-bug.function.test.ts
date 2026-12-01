/**
 * Stackra file contract:
 * Purpose: unit tests of `checkBug`: a bug folder is <key>-<slug> and has a regression test tagged @covers <key>:BUG.
 * Boundary: test only; pure inputs.
 * Runtime: node (vitest)
 * Governing contract: ADR 0502; ADR 0120; ADR 0022 (test placement); STA-2941.
 */
import { describe, expect, it } from "@stackra/testing";

import { checkBug } from "#core/functions/check-bug.function";
import { keyScheme } from "#core/functions/key-scheme.function";

const keys = keyScheme({
  kind: "linear",
  team: "STA",
  branchPrefix: "figentra",
  otherBranchPrefixes: ["delegate"],
});
const bugs = ".agents/specs/bugs";

describe("checkBug", () => {
  it("passes a tagged regression test", () => {
    expect(checkBug("sta-7-crash", "// @covers sta-7:BUG", keys, bugs)).toEqual([]);
  });

  it("names a misnamed folder and a missing test", () => {
    expect(checkBug("crash", "", keys, bugs)).toEqual([
      ".agents/specs/bugs/crash: folder is not `<key>-<slug>`",
    ]);
    expect(checkBug("sta-7-crash", "// @covers sta-77:BUG", keys, bugs)).toEqual([
      ".agents/specs/bugs/sta-7-crash: no regression test carries `@covers sta-7:BUG`",
    ]);
  });
});
