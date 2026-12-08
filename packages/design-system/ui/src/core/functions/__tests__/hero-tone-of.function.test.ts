/**
 * Stackra file contract:
 * Purpose: proves `heroToneOf` hands HeroUI the five shared tones as they are and `default` for the feedback family's
 *          `ai` and `loading`, which have no colour of their own.
 * Boundary: pure function; no stubs.
 * Runtime: node
 * Governing contract: ADR 0302 (decision 3); ADR 0022 (test placement); STA-3748.
 */
import { Enum, Tone } from "@stackra/contracts";

import { heroToneOf } from "#core/functions/hero-tone-of.function";

describe("heroToneOf", () => {
  it.each(Enum.values(Tone))("keeps %s", (tone) => {
    expect(heroToneOf(tone)).toBe(tone);
  });

  it.each(["ai", "loading"] as const)("draws %s as the neutral default", (tone) => {
    expect(heroToneOf(tone)).toBe("default");
  });
});
