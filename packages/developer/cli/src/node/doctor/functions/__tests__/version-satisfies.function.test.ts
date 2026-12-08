/**
 * Stackra file contract:
 * Purpose: unit tests of `versionSatisfies`, the `engines` range reader `stackra dev` uses to decide whether the node
 *          and pnpm on PATH are new enough without mise (STA-3777): floors, bare and partial versions, caret and
 *          tilde ranges, spaced comparators, `||` alternatives, a leading `v` and prerelease tags, and `undefined`
 *          (never a guess) for a range it cannot read.
 * Boundary: test only; pure function, no process or file.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-3777.
 */
import { describe, expect, it } from "@stackra/testing";

import { versionSatisfies } from "#node/doctor/functions/version-satisfies.function";

describe("versionSatisfies", () => {
  it("reads the floors a created app's engines use", () => {
    expect(versionSatisfies("v24.11.0", ">=24.0.0")).toBe(true);
    expect(versionSatisfies("24.0.0", ">=24.0.0")).toBe(true);
    expect(versionSatisfies("v22.3.0", ">=24.0.0")).toBe(false);
    expect(versionSatisfies("12.16.1", ">= 12")).toBe(true);
    expect(versionSatisfies("11.9.0", ">=12.0.0")).toBe(false);
  });

  it("reads bare, partial, caret and tilde versions the way npm does", () => {
    expect(versionSatisfies("24.5.1", "24")).toBe(true);
    expect(versionSatisfies("25.0.0", "24.x")).toBe(false);
    expect(versionSatisfies("12.16.1", "^12.1.0")).toBe(true);
    expect(versionSatisfies("13.0.0", "^12.1.0")).toBe(false);
    expect(versionSatisfies("12.2.0", "~12.1.0")).toBe(false);
    expect(versionSatisfies("12.1.9", "~12.1.0")).toBe(true);
    expect(versionSatisfies("0.3.5", "^0.3.1")).toBe(true);
    expect(versionSatisfies("0.4.0", "^0.3.1")).toBe(false);
  });

  it("joins comparators with and, alternatives with or, and ignores prerelease tags", () => {
    expect(versionSatisfies("24.1.0", ">=24.0.0 <25")).toBe(true);
    expect(versionSatisfies("25.1.0", ">=24.0.0 <25")).toBe(false);
    expect(versionSatisfies("22.12.0", "^20.19.0 || >=22.12.0")).toBe(true);
    expect(versionSatisfies("21.0.0", "^20.19.0 || >=22.12.0")).toBe(false);
    expect(versionSatisfies("v24.0.0-nightly2026", ">=24.0.0")).toBe(true);
    expect(versionSatisfies("1.0.0", "*")).toBe(true);
  });

  it("answers undefined, never a guess, for what it cannot read", () => {
    expect(versionSatisfies("24.0.0", "24.0.0 - 25.0.0")).toBeUndefined();
    expect(versionSatisfies("24.0.0", ">24")).toBeUndefined();
    expect(versionSatisfies("not a version", ">=24.0.0")).toBeUndefined();
    expect(versionSatisfies("24.0.0", "latest")).toBeUndefined();
  });
});
