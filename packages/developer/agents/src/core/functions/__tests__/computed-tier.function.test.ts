/**
 * Stackra file contract:
 * Purpose: unit tests of `computedTier`: the Stackra path floors raise a diff's tier; specs, docs and tests never do; the neutral rules keep trivial.
 * Boundary: test only; pure inputs.
 * Runtime: node (vitest)
 * Governing contract: ADR 0502; ADR 0120; ADR 0022 (test placement); STA-2941.
 */
import { describe, expect, it } from "@stackra/testing";

import { SPEC_RULE_SETS } from "#core/constants/spec-rule-sets.constant";
import { checkTier } from "#core/functions/check-tier.function";
import { computedTier } from "#core/functions/computed-tier.function";

describe("computedTier", () => {
  it("sets big for a new package and feature for a contract", () => {
    expect(
      computedTier(
        [{ status: "A", path: "packages/developer/agents/package.json" }],
        SPEC_RULE_SETS.stackra,
      ).tier,
    ).toBe("big");
    const contract = computedTier(
      [{ status: "M", path: "packages/data/db/src/contracts/x.ts" }],
      SPEC_RULE_SETS.stackra,
    );
    expect(contract).toEqual({
      tier: "feature",
      reasons: ["a public contract: packages/data/db/src/contracts/x.ts"],
    });
  });

  it("ignores neutral paths and the neutral rules", () => {
    expect(
      computedTier(
        [{ status: "M", path: "packages/a/b/src/contracts/__tests__/x.test.ts" }],
        SPEC_RULE_SETS.stackra,
      ).tier,
    ).toBe("trivial");
    expect(
      computedTier([{ status: "A", path: "packages/a/b/package.json" }], SPEC_RULE_SETS.neutral)
        .tier,
    ).toBe("trivial");
  });
});

describe("checkTier", () => {
  it("refuses a declared tier below the computed one", () => {
    expect(checkTier({ declared: "feature", computed: "big", reasons: ["a new package"] })).toEqual(
      [
        "tier: the diff needs at least big (a new package), but the spec declares feature (ADR 0502)",
      ],
    );
    expect(checkTier({ computed: "feature", reasons: ["x"] })[0]).toMatch(
      /branch has no spec \(trivial\)/,
    );
    expect(checkTier({ declared: "big", computed: "feature" })).toEqual([]);
  });
});
