/**
 * Stackra file contract:
 * Purpose: unit tests of `missingMiseTools`: a tool with an uninstalled version is named, and the engine is never
 *          required from mise any more, whatever backend names it, because Stackra delivers its own (loop 1 step 8).
 * Boundary: test only; pure.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0027; amendment 2026-12-04 loop 1, step 8.
 */
import { describe, expect, it } from "@stackra/testing";

import { missingMiseTools } from "#node/doctor/functions/missing-mise-tools.function";

describe("missingMiseTools", () => {
  it("names uninstalled tools but never the engine, which Stackra delivers itself", () => {
    expect(
      missingMiseTools({
        uv: [{ installed: false }],
        node: [{ installed: true }],
        "aqua:encoredev/encore": [{ installed: false }],
        encore: [{ installed: false }],
      }),
    ).toEqual(["uv"]);
    expect(missingMiseTools(null)).toEqual([]);
  });
});
