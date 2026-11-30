/**
 * Stackra file contract:
 * Purpose: unit and type tests of `EncoreEndpointMode`: an `Enum.of` whose codes, order and case names are the contract
 *          (ADR 0237, STA-2934: raw by default, typed by opt-in).
 * Boundary: test only; imports the subject through its `#core` alias and the runner through @stackra/testing.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0269 (tests import @stackra/testing); ADR 0294 (decision 16).
 */
import { describe, expect, it } from "@stackra/testing";

import { Enum } from "#core/bases/enum.base";
import { EncoreEndpointMode } from "#core/enums/encore-endpoint-mode.enum";

describe("EncoreEndpointMode", () => {
  it("holds exactly these codes, in this order", () => {
    expect(Enum.values(EncoreEndpointMode)).toEqual(["raw", "typed"]);
  });

  it("is a frozen Enum.of value whose case names are the PascalCase of the codes", () => {
    expect(Object.isFrozen(EncoreEndpointMode)).toBe(true);
    for (const [caseName, code] of Object.entries(EncoreEndpointMode) as [string, string][])
      expect(caseName.toLowerCase()).toBe(code.replaceAll("_", "").toLowerCase());
  });

  it("writes every code in snake_case", () => {
    for (const code of Enum.values(EncoreEndpointMode))
      expect(code).toMatch(/^[a-z][a-z0-9]*(?:_[a-z0-9]+)*$/);
  });

  it("has a type of the same name that refuses other strings", () => {
    const code: EncoreEndpointMode = EncoreEndpointMode.Typed;
    // @ts-expect-error -- not a code of EncoreEndpointMode
    const wrong: EncoreEndpointMode = "not_a_code";
    expect([code, wrong]).toEqual([EncoreEndpointMode.Typed, "not_a_code"]);
  });
});
