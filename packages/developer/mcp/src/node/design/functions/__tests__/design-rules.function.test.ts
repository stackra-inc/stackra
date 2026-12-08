/**
 * Stackra file contract:
 * Purpose: unit tests of `designRules`: the numbered hard rules read from the skill, each split into rule and reason.
 * Boundary: test only; in-memory sources over the shared fixtures.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-3660.
 */
import { describe, expect, it } from "@stackra/testing";

import { designRules } from "#node/design/functions/design-rules.function";

import { DESIGN_FIXTURES } from "./design-sources.fixture";

/** The shared fixtures this file uses. */
const { fakeSources } = DESIGN_FIXTURES;

describe("designRules", () => {
  it("answers the hard rules with their reasons", () => {
    expect(designRules({}, fakeSources())).toEqual({
      ok: true,
      source: "skills/stackra-ui/SKILL.md, section Hard rules",
      count: 2,
      rules: [
        {
          number: 1,
          rule: "Import components from @stackra/ui/react",
          reason: "the wrappers carry the Stackra props.",
        },
        { number: 2, rule: "One main action per screen", reason: "" },
      ],
    });
  });
});
