/**
 * Stackra file contract:
 * Purpose: unit tests of `parseCheckOptions`: every phase but `test`, `coverage` and the gate-only `design` by default,
 *          `design` only when named, `--only`/`--skip`, alias presets that flags override, `--with-tests`, the
 *          retired `spec` name accepted for one release, and the usage errors for an unknown phase or format.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0282 (decision 3); ADR 0022 (test placement).
 */
import { describe, expect, it } from "@stackra/testing";

import { CliUsageError } from "#node/errors/cli-usage.error";
import { parseCheckOptions } from "#node/functions/parse-check-options.function";

describe("parseCheckOptions", () => {
  it("runs every phase except the opt-in test and coverage phases, as text, without fixing", () => {
    const options = parseCheckOptions({}, {});
    expect(options.phases).toEqual([
      "config",
      "format",
      "spelling",
      "secrets",
      "structure",
      "docs",
      "lint",
      "bypass",
      "hooks",
      "gen",
      "typecheck",
      "catalogues",
    ]);
    expect(options).toMatchObject({
      fix: false,
      affected: false,
      keepGoing: false,
      format: "text",
      base: undefined,
    });
    expect(parseCheckOptions({ "keep-going": true }, {}).keepGoing).toBe(true);
  });

  it("keeps phase order for --only, drops --skip, and adds test on request", () => {
    expect(parseCheckOptions({ only: "lint,format" }, {}).phases).toEqual(["format", "lint"]);
    expect(parseCheckOptions({ skip: "secrets,spelling", "with-tests": true }, {}).phases).toEqual([
      "config",
      "format",
      "structure",
      "docs",
      "lint",
      "bypass",
      "hooks",
      "gen",
      "typecheck",
      "catalogues",
      "test",
      "coverage",
    ]);
    expect(parseCheckOptions({ only: "test" }, {}).phases).toEqual(["test"]);
    // The gate-only design phase runs only when named, never by default or with --with-tests.
    expect(parseCheckOptions({ only: "design" }, {}).phases).toEqual(["design"]);
    expect(parseCheckOptions({}, { only: ["bypass", "design"] }).phases).toEqual([
      "bypass",
      "design",
    ]);
    expect(parseCheckOptions({ only: "coverage" }, {}).phases).toEqual(["coverage"]);
    expect(parseCheckOptions({ only: "lint", "with-tests": true }, {}).phases).toEqual([
      "lint",
      "test",
      "coverage",
    ]);
    expect(parseCheckOptions({ skip: "coverage" }, { withTests: true }).phases).toContain("test");
    expect(parseCheckOptions({ skip: "coverage" }, { withTests: true }).phases).not.toContain(
      "coverage",
    );
  });

  // The `spec` phase is retired (2026-12-04); for one release its name is accepted and selects or skips nothing.
  it("accepts the retired spec phase by name without running anything for it", () => {
    expect(parseCheckOptions({ only: "config,spec" }, {}).phases).toEqual(["config"]);
    expect(parseCheckOptions({ skip: "spec" }, {}).phases).not.toContain("spec");
  });

  it("applies an alias's presets, which flags override", () => {
    expect(parseCheckOptions({}, { only: ["format", "lint"], fix: true })).toMatchObject({
      phases: ["format", "lint"],
      fix: true,
    });
    expect(parseCheckOptions({ only: "docs" }, { only: ["format", "lint"] }).phases).toEqual([
      "docs",
    ]);
    expect(
      parseCheckOptions({ affected: true, base: "origin/dev", format: "json" }, {}),
    ).toMatchObject({
      affected: true,
      base: "origin/dev",
      format: "json",
    });
  });

  it("refuses an unknown phase or format", () => {
    expect(() => parseCheckOptions({ only: "lint,typo" }, {})).toThrow(CliUsageError);
    expect(() => parseCheckOptions({ skip: "nope" }, {})).toThrow(/unknown phase nope/);
    expect(() => parseCheckOptions({ format: "xml" }, {})).toThrow(/unknown format xml/);
  });
});
