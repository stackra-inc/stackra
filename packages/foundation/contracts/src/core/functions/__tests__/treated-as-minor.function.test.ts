/**
 * Stackra file contract:
 * Purpose: tests of `treatedAsMinor`, the one rule every voice and model gate shares (ADR 0538 decision 27): a known
 *          minor is a minor in every mode; everyone is in the strict mode; an unknown age is a minor whenever
 *          `unknownAgeIsMinor` is set, in the off mode too; a known adult in the off mode is not.
 * Boundary: unit tier, pure.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0538 (decision 27); STA-3328.
 */
import { describe, expect, it } from "@stackra/testing";

import { treatedAsMinor } from "#core/functions/treated-as-minor.function";

describe("treatedAsMinor", () => {
  it.each([
    [true, "off", false, true],
    [false, "strict", false, true],
    [undefined, "off", true, true],
    [undefined, "strict", false, true],
    [undefined, "off", false, false],
    [false, "off", true, false],
  ] as const)(
    "known %s, mode %s, unknownAgeIsMinor %s: %s",
    (known, mode, unknownAgeIsMinor, minor) => {
      expect(treatedAsMinor(known, { mode, unknownAgeIsMinor })).toBe(minor);
    },
  );
});
