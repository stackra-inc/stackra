/**
 * Stackra file contract:
 * Purpose: unit tests of `article`: `an` before words that start with a vowel, in either case, and `a` otherwise
 *          (STA-3474: "record a audit entry").
 * Boundary: test only; pure.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0007.
 */
import { describe, expect, it } from "@stackra/testing";

import { article } from "#node/feature-scaffold/functions/article.function";

describe(article, () => {
  it.each([
    ["audit entry", "an"],
    ["order", "an"],
    ["Invoice", "an"],
    ["note", "a"],
    ["price list", "a"],
  ])("%s takes %s", (words, expected) => {
    expect(article(words)).toBe(expected);
  });
});
