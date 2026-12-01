/**
 * Stackra file contract:
 * Purpose: unit tests of `keyScheme`: keys in branches, folders, trailers and bare numbers; the branch shape; any prefix without a tracker.
 * Boundary: test only; pure inputs.
 * Runtime: node (vitest)
 * Governing contract: ADR 0502; ADR 0120; ADR 0022 (test placement); STA-2941.
 */
import { describe, expect, it } from "@stackra/testing";

import { keyScheme } from "#core/functions/key-scheme.function";

const keys = keyScheme({
  kind: "linear",
  team: "STA",
  branchPrefix: "figentra",
  otherBranchPrefixes: ["delegate"],
});

describe("keyScheme", () => {
  it("reads the configured prefix's keys", () => {
    expect(keys.parse("see STA-12 now")).toBe("sta-12");
    expect(keys.parse("#7")).toBe("sta-7");
    expect(keys.keys("Refs: STA-1, sta-22")).toEqual(["sta-1", "sta-22"]);
    expect(keys.folderKey("sta-12-billing-export")).toBe("sta-12");
    expect(keys.folderKey("billing")).toBeUndefined();
    expect(keys.display("sta-12")).toBe("STA-12");
    expect(keys.folder("sta-3", "x")).toBe("sta-3-x");
  });

  it("checks the branch shape with every prefix", () => {
    expect(keys.isBranch("figentra/sta-12-export")).toBe(true);
    expect(keys.isBranch("delegate/sta-12-export")).toBe(true);
    expect(keys.isBranch("feature/export")).toBe(false);
    expect(keys.branchShape).toBe("figentra|delegate/sta-<n>-<slug>");
  });

  it("takes any <letters>-<n> key without a tracker, and the gh and jira prefixes", () => {
    const any = keyScheme(undefined);
    expect(any.folderKey("os-4-thing")).toBe("os-4");
    expect(any.parse("12")).toBeUndefined();
    expect(keyScheme({ kind: "github-issues" }).parse("#9")).toBe("gh-9");
    expect(keyScheme({ kind: "jira", project: "ABC" }).parse("ABC-1")).toBe("abc-1");
  });
});
