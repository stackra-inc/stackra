/**
 * Stackra file contract:
 * Purpose: unit tests of `designTokens`: with no input, groups and counts only; with a prefix, the variables with their
 *          values per scope; a scheme drops the other scheme's values; `limit` truncates and says so.
 * Boundary: test only; in-memory sources over the shared fixtures.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-3660.
 */
import { describe, expect, it } from "@stackra/testing";

import { designTokens } from "#node/design/functions/design-tokens.function";

import { DESIGN_FIXTURES } from "./design-sources.fixture";

/** The shared fixtures this file uses. */
const { fakeSources } = DESIGN_FIXTURES;

describe("designTokens", () => {
  it("answers groups and counts, not variables, with no input", () => {
    const doc = designTokens({}, fakeSources());

    expect(doc).toMatchObject({ ok: true, total: 7, groups: { "--radius": 3 } });
    expect(doc["smallGroups"]).toEqual({
      groups: 4,
      tokens: 4,
      names: ["--color", "--font", "--surface", "--text"],
    });
    expect(doc["scopes"]).toEqual({ root: 5, theme: 1, light: 2, dark: 2, "material:glass": 1 });
    expect(doc["tokens"]).toBeUndefined();
  });

  it("filters by prefix and scheme, and truncates at limit", () => {
    expect(designTokens({ prefix: "--radius-md" }, fakeSources())["tokens"]).toEqual([
      { name: "--radius-md", root: "10px" },
    ]);
    expect(designTokens({ prefix: "--surface", scheme: "dark" }, fakeSources())["tokens"]).toEqual([
      { name: "--surface", dark: "#000", "material:glass": "rgb(255 255 255 / 0.6)" },
    ]);
    const cut = designTokens({ prefix: "--radius", limit: 2 }, fakeSources());
    expect(cut).toMatchObject({ total: 3, returned: 2 });
    expect(cut["truncated"]).toMatch(/Showing 2 of 3/);
  });
});
