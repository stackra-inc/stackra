/**
 * Stackra file contract:
 * Purpose: proves `isRequirementUrl` takes a full `https:` or `http:` address (trimmed) and refuses a bare host, another
 *          scheme, blank text and text that is no URL.
 * Boundary: unit test of a pure function.
 * Runtime: isomorphic
 * Governing contract: ADR 0022 (test placement); STA-3735.
 */
import { isRequirementUrl } from "#core/functions/is-requirement-url.function";

describe("isRequirementUrl", () => {
  it.each(["https://example.com/privacy", "http://example.com", "  https://example.com/support  "])(
    "takes %s",
    (value) => {
      expect(isRequirementUrl(value)).toBe(true);
    },
  );

  it.each([
    "",
    "   ",
    "example.com/privacy",
    "ftp://example.com",
    "mailto:help@example.com",
    "not a url",
  ])("refuses %j", (value) => {
    expect(isRequirementUrl(value)).toBe(false);
  });
});
