/**
 * Stackra file contract:
 * Purpose: unit tests of `insideEngineTest`: any one of the runtime configuration or app metadata variables the
 *          engine's test run sets marks the inside; none, or only empty ones, is the outside.
 * Boundary: test only; plain objects stand in for the environment.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0182 (decision 3); STA-2838.
 */
import { describe, expect, it } from "@stackra/testing";

import { insideEngineTest } from "#node/functions/inside-engine-test.function";

describe(insideEngineTest, () => {
  it("is inside when the engine's test run handed over its runtime configuration or app metadata", () => {
    for (const name of [
      "ENCORE_RUNTIME_CONFIG",
      "ENCORE_RUNTIME_CONFIG_PATH",
      "ENCORE_APP_META",
      "ENCORE_APP_META_PATH",
    ])
      expect(insideEngineTest({ [name]: "set" })).toBe(true);
  });

  it("is outside with none of them, or only empty ones", () => {
    expect(insideEngineTest({})).toBe(false);
    expect(insideEngineTest({ ENCORE_RUNTIME_CONFIG: "", PATH: "/usr/bin" })).toBe(false);
  });
});
