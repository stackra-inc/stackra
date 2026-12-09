/**
 * Stackra file contract:
 * Purpose: unit tests of `shareCardOf` (STA-3788): the home page's card is `og/index.png`, a page's card mirrors its
 *          path, a language's home is a file beside its folder, and a trailing slash changes nothing.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-3788.
 */
import { describe, expect, it } from "@stackra/testing";

import { shareCardOf } from "#core/functions/share-card-of.function";

describe("shareCardOf", () => {
  it("names each page's card file", () => {
    expect(shareCardOf("/")).toBe("og/index.png");
    expect(shareCardOf("/ar")).toBe("og/ar.png");
    expect(shareCardOf("/guides/install")).toBe("og/guides/install.png");
    expect(shareCardOf("/guides/install/")).toBe("og/guides/install.png");
  });
});
