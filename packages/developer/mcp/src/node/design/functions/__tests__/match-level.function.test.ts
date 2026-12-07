/**
 * Stackra file contract:
 * Purpose: unit tests of the search words: `wordsOf` splits camel case; `wordStem` and `matchLevel` make approve,
 *          approval and approved meet; `nearestNames` ranks a close spelling first and honours its cut-off;
 *          `oneLine` cuts at the first sentence.
 * Boundary: test only; pure text.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-3660.
 */
import { describe, expect, it } from "@stackra/testing";

import { matchLevel } from "#node/design/functions/match-level.function";
import { nearestNames } from "#node/design/functions/nearest-names.function";
import { oneLine } from "#node/design/functions/one-line.function";
import { wordStem } from "#node/design/functions/word-stem.function";
import { wordsOf } from "#node/design/functions/words-of.function";

describe("matchLevel", () => {
  it("splits camel case and makes approve, approval and approved meet", () => {
    expect(wordsOf("ApprovalCard isLoading HTMLView")).toEqual([
      "approval",
      "card",
      "is",
      "loading",
      "html",
      "view",
    ]);
    expect(
      new Set(["approve", "approves", "approved", "approving", "approval"].map(wordStem)),
    ).toEqual(new Set(["approv"]));
    expect(matchLevel("approve", "approve")).toBe(1);
    expect(matchLevel("approve", "approval")).toBe(0.9);
    expect(matchLevel("placeholder", "placement")).toBe(0.6);
    expect(matchLevel("card", "cart")).toBe(0);
  });

  it("ranks the nearest names and cuts descriptions at the first sentence", () => {
    expect(nearestNames("Buton", ["Badge", "Button", "ButtonGroup"])[0]).toBe("Button");
    expect(nearestNames("zzzzzz", ["check"], 5, 2)).toEqual([]);
    expect(oneLine("Shows a value.  Second sentence.")).toBe("Shows a value.");
    expect(oneLine("x".repeat(200), 10)).toBe(`${"x".repeat(9)}…`);
  });
});
