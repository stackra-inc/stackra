/**
 * Stackra file contract:
 * Purpose: proves `pathKey` gives one spelling per site path: a leading slash, no trailing slash, no query or
 *          fragment, lower case, and `/` for the home page.
 * Boundary: the function alone.
 * Runtime: node (vitest)
 * Governing contract: ADR 0440 (decision 3); ADR 0022 (test placement).
 */
import { describe, expect, it } from "vitest";

import { pathKey } from "../path-key.function";

describe("pathKey", () => {
  it.each([
    ["", "/"],
    ["/", "/"],
    ["//", "/"],
    ["About/", "/about"],
    ["/about?x=1#top", "/about"],
    ["/docs/Start/", "/docs/start"],
  ])("%s is %s", (path, key) => {
    expect(pathKey(path)).toBe(key);
  });
});
