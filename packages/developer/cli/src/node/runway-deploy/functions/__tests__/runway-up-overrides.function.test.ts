/**
 * Stackra file contract:
 * Purpose: unit test of `runwayUpOverrides` (STA-3856): the CLI puts an available `deploy` stage in place of
 *          Runway's, which alone answers that the deploy needs `stackra runway up`.
 * Boundary: test only; the stage is built, never run, so nothing is deployed.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-3856.
 */
import type { CommandIo } from "@stackra/console";
import { describe, expect, it } from "@stackra/testing";

import { runwayUpOverrides } from "#node/runway-deploy/functions/runway-up-overrides.function";

describe(runwayUpOverrides, () => {
  it("puts the deploy stage in, and nothing else", () => {
    const overrides = runwayUpOverrides({} as CommandIo);

    expect(Object.keys(overrides)).toEqual(["deploy"]);
    expect(overrides.deploy?.available).toBe(true);
  });
});
