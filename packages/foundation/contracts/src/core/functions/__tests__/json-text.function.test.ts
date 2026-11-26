/**
 * Stackra file contract:
 * Purpose: unit tests of `jsonText`: a `bigint` past 2^53 at any depth is its exact digit text, everything else is
 *          what `JSON.stringify` writes, and a top-level `undefined` is `null`.
 * Boundary: test only; pure.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0269; ADR 0133 (decision 2, as amended 2026-11-26); STA-1414.
 */
import { describe, expect, it } from "@stackra/testing";

import { jsonText } from "#core/functions/json-text.function";

describe(jsonText, () => {
  it("writes a bigint past 2^53 as its exact digit text, at any depth", () => {
    const text = jsonText({
      position: 9_007_199_254_740_993n,
      nested: { least: -(2n ** 63n), list: [2n ** 63n - 1n, 0n] },
    });
    expect(text).toBe(
      '{"position":"9007199254740993","nested":{"least":"-9223372036854775808","list":["9223372036854775807","0"]}}',
    );
    expect(() => JSON.stringify({ position: 1n })).toThrow(TypeError);
  });

  it("writes everything else as JSON does", () => {
    const value = { at: new Date(0), rate: "12.50", count: 3, skipped: undefined, ok: true };
    expect(jsonText(value)).toBe(JSON.stringify(value));
    expect(jsonText([1, "a", null])).toBe('[1,"a",null]');
  });

  it("writes a top-level undefined as null", () => {
    expect(jsonText(undefined)).toBe("null");
    expect(jsonText(null)).toBe("null");
  });
});
