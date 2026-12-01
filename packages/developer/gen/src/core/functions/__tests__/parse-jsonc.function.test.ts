/**
 * Stackra file contract:
 * Purpose: unit tests of `parseJsonc`: comments and trailing commas are dropped outside strings, comment-like text in
 *          a string is kept, a commented-out entry is absent, and invalid text throws.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-2934.
 */
import { describe, expect, it } from "@stackra/testing";

import { parseJsonc } from "#core/functions/parse-jsonc.function";

describe(parseJsonc, () => {
  it("drops comments and trailing commas outside strings", () => {
    expect(parseJsonc('// head\n{ "a": [1, 2, /* two */], "b": "x", // tail\n }')).toEqual({
      a: [1, 2],
      b: "x",
    });
  });

  it("keeps comment-like text and commas inside strings", () => {
    expect(parseJsonc('{ "url": "https://x.test/*a*/", "s": "a, }" }')).toEqual({
      url: "https://x.test/*a*/",
      s: "a, }",
    });
  });

  it("never counts a commented-out entry", () => {
    expect(parseJsonc('{ "paths": {\n  // "~encore/*": ["./encore.gen/*"]\n} }')).toEqual({
      paths: {},
    });
    expect(parseJsonc('{ "paths": { /* "~encore/*": ["./encore.gen/*"] */ } }')).toEqual({
      paths: {},
    });
  });

  it("throws on invalid text and an unterminated comment", () => {
    expect(() => parseJsonc("{ a: 1 }")).toThrow(SyntaxError);
    expect(() => parseJsonc("{ /* open")).toThrow(/unterminated/);
  });
});
