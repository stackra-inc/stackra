/**
 * Stackra file contract:
 * Purpose: unit tests of `checkVague`: a listed vague word in an FR, NFR or AC line (continuations too, inline code aside) fails a big spec and warns otherwise.
 * Boundary: test only; pure inputs.
 * Runtime: node (vitest)
 * Governing contract: ADR 0502; ADR 0120; ADR 0022 (test placement); STA-2941.
 */
import { describe, expect, it } from "@stackra/testing";

import { checkVague } from "#core/functions/check-vague.function";

const text =
  "- **FR-001**: THE api SHALL be fast\n  and `quickly` cached\n- ~~**AC-002**~~: fast\nfast prose\n";

describe("checkVague", () => {
  it("fails a big spec and warns a feature spec", () => {
    const found = [
      'spec.md: FR-001 uses the vague term "fast" (state a measurable value; .agents/quality-words.yaml has an example) (FR-29)',
    ];
    expect(checkVague(text, ["fast", "quickly"], "big")).toEqual({ problems: found, warnings: [] });
    expect(checkVague(text, ["fast"], "feature")).toEqual({ problems: [], warnings: found });
  });
});
