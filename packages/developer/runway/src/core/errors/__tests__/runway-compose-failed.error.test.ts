/**
 * Stackra file contract:
 * Purpose: unit tests of `RunwayComposeFailedError` (STA-3273): its name, its step, and a message that names the step.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); the 2026-12-04 loop 1 plan, step 10.
 */
import { describe, expect, it } from "@stackra/testing";

import { RunwayComposeFailedError } from "#core/errors/runway-compose-failed.error";

describe("RunwayComposeFailedError", () => {
  it("names the step that failed", () => {
    const error = new RunwayComposeFailedError("smoke", "no /healthz answer");
    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe("RunwayComposeFailedError");
    expect(error.step).toBe("smoke");
    expect(error.message).toBe("compose smoke failed: no /healthz answer");
  });
});
