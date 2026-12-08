/**
 * Stackra file contract:
 * Purpose: unit tests of the design source parsers: `parseIconNames` reads quoted and bare keys of the registry call only;
 *          `parseThemeTokens` reads scopes, keeps the last value of a name in a scope and skips overrides;
 *          `parseDesignRules` reads the numbered items under Hard rules and stops at the next heading.
 * Boundary: test only; pure text.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-3660.
 */
import { describe, expect, it } from "@stackra/testing";

import { parseDesignRules } from "#node/design/functions/parse-design-rules.function";
import { parseIconNames } from "#node/design/functions/parse-icon-names.function";
import { parseThemeTokens } from "#node/design/functions/parse-theme-tokens.function";

import { DESIGN_FIXTURES } from "./design-sources.fixture";

/** The shared fixtures this file uses. */
const { SKILL_MD, THEME_CSS } = DESIGN_FIXTURES;

describe("parseIconNames", () => {
  it("reads the quoted and bare keys of the registry call only", () => {
    const source =
      'const other = { nope: 1 };\nexport const UI_ICONS = defineIconRegistry({\n  check: Check,\n  "circle-check": CircleCheck,\n});\n';
    expect(parseIconNames(source)).toEqual(["check", "circle-check"]);
    expect(() => parseIconNames("export const x = 1;")).toThrow(/defineIconRegistry/);
  });
});

describe("parseThemeTokens", () => {
  it("reads the scopes, keeps the last value in a scope and skips overrides", () => {
    const set = parseThemeTokens(THEME_CSS);

    expect(set.skippedBlocks).toBe(1);
    expect(set.tokens.find((token) => token.name === "--radius-md")?.values).toEqual({
      root: "10px",
    });
    expect(set.tokens.find((token) => token.name === "--surface")?.values).toEqual({
      light: "#fff",
      dark: "#000",
      "material:glass": "rgb(255 255 255 / 0.6)",
    });
    expect(set.tokens.find((token) => token.name === "--font")?.values).toEqual({
      root: "'Inter', sans-serif",
    });
  });
});

describe("parseDesignRules", () => {
  it("reads the numbered items under Hard rules and stops at the next heading", () => {
    expect(parseDesignRules(SKILL_MD).map((rule) => rule.number)).toEqual([1, 2]);
    expect(() => parseDesignRules("# no rules here")).toThrow(/Hard rules/);
  });
});
