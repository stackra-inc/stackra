/**
 * Stackra file contract:
 * Purpose: unit tests of `article`: `an` before words that start with a vowel sound, in either case, and `a`
 *          otherwise (STA-3474: "record a audit entry"), with the spellings whose sound is not their first letter's: a
 *          `u` read as "you" (`a user`, `a unit`), `eu`, and a silent `h` (`an hour`).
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
    // A `u` read as "you" takes `a`; a `u` before two consonants keeps `an` (review of STA-3474).
    ["user", "a"],
    ["unit price", "a"],
    ["usage record", "a"],
    ["update log", "an"],
    ["umbrella", "an"],
    ["euro price", "a"],
    // A silent `h` takes `an`.
    ["hour", "an"],
  ])("%s takes %s", (words, expected) => {
    expect(article(words)).toBe(expected);
  });
});
