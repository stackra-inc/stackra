/**
 * Stackra file contract:
 * Purpose: unit tests of `normaliseLocaleTag` (review L8): the POSIX `ar_SA` and a lower-case `ar-sa` become `ar-SA`,
 *          a valid tag stays, and a malformed one comes back trimmed and dashed for the schema to refuse.
 * Boundary: test only; pure, uses the runtime's `Intl`.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-3298; BCP 47.
 */
import { describe, expect, it } from "@stackra/testing";

import { normaliseLocaleTag } from "#contracts/functions/normalise-locale-tag.function";

describe(normaliseLocaleTag, () => {
  it.each([
    ["ar_SA", "ar-SA"],
    ["ar-sa", "ar-SA"],
    [" en ", "en"],
    ["zh_Hant_TW", "zh-Hant-TW"],
  ])("normalises %s to %s", (tag, expected) => {
    expect(normaliseLocaleTag(tag)).toBe(expected);
  });

  it("leaves a malformed tag for the schema to refuse", () => {
    expect(normaliseLocaleTag(" not a tag! ")).toBe("not a tag!");
  });
});
