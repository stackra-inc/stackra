/**
 * Stackra file contract:
 * Purpose: unit tests of `fillProse`: words fill each line up to 100 columns, an inline code span with spaces is
 *          never broken, a word longer than the width stands alone, and empty text gives no line.
 * Boundary: test only; pure input.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-3294 question 7.
 */
import { describe, expect, it } from "@stackra/testing";

import { fillProse } from "#node/functions/fill-prose.function";

describe("fillProse", () => {
  it("fills lines up to 100 columns", () => {
    const lines = fillProse("word ".repeat(60));
    expect(lines.every((line) => line.length <= 100)).toBe(true);
    expect(lines[0]).toHaveLength(99);
    expect(lines.join(" ")).toBe("word ".repeat(60).trim());
  });

  it("keeps an inline code span with its spaces in one piece", () => {
    const lines = fillProse(`${"a".repeat(90)} \`stackra gen --check\`, then the tests.`);
    expect(lines).toEqual(["a".repeat(90), "`stackra gen --check`, then the tests."]);
  });

  it("keeps a word longer than the width whole, and answers nothing for empty text", () => {
    expect(fillProse(`${"x".repeat(120)} y`)).toEqual(["x".repeat(120), "y"]);
    expect(fillProse("  ")).toEqual([]);
  });
});
