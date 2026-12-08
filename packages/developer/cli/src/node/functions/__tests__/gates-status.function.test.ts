/**
 * Stackra file contract:
 * Purpose: unit tests of `gatesStatus`: a failed phase is `red` before anything else; a phase that could not run (not
 *          installed, skipped by `--allow-skip`, not run) is a `gap`; a phase that does not apply is neither.
 * Boundary: test only; pure function over rows.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-3633.
 */
import { describe, expect, it } from "vitest";

import { gatesStatus } from "#node/functions/gates-status.function";

/** A phase row with `status`. */
const row = (phase: string, status: string) => ({
  phase,
  status,
  findings: 0,
  fixable: 0,
  durationMs: 1,
});

describe(gatesStatus, () => {
  it("is green when every phase passed or did not apply", () => {
    expect(
      gatesStatus([row("gen", "passed"), row("bypass", "skipped (the core repository)")]),
    ).toBe("green");
    expect(gatesStatus([])).toBe("green");
  });

  it("is a gap when a phase could not run", () => {
    for (const status of [
      "skipped (not installed)",
      "skipped by --allow-skip (not installed)",
      "not run",
    ])
      expect(gatesStatus([row("gen", "passed"), row("design", status)])).toBe("gap");
  });

  it("is red when a phase failed, even next to a gap", () => {
    expect(gatesStatus([row("gen", "failed"), row("design", "skipped (not installed)")])).toBe(
      "red",
    );
  });
});
