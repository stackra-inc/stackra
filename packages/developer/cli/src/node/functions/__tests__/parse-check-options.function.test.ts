/**
 * Stackra file contract:
 * Purpose: unit tests of `parseCheckOptions`: every phase but `test` by default, `--only`/`--skip`, alias presets that
 *          flags override, `--with-tests`, the retired `spec` name accepted for one release, and the usage errors for
 *          an unknown phase or format.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0282 (decision 3); ADR 0022 (test placement).
 */
import { describe, expect, it } from "@stackra/testing";

import { CliUsageError } from "#node/errors/cli-usage.error";
import { parseCheckOptions } from "#node/functions/parse-check-options.function";

describe("parseCheckOptions", () => {
  it("runs every phase except the opt-in test tiers, as text, without fixing", () => {
    const options = parseCheckOptions({}, {});
    expect(options.phases).toEqual([
      "config",
      "format",
      "spelling",
      "secrets",
      "structure",
      "docs",
      "lint",
      "hooks",
      "gen",
      "typecheck",
      "catalogues",
      "commits",
      "tiers",
      "deps",
      "build",
      "migrations",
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

  it("keeps phase order for --only, drops --skip, and adds both test tiers on request", () => {
    expect(parseCheckOptions({ only: "lint,format" }, {}).phases).toEqual(["format", "lint"]);
    expect(parseCheckOptions({ skip: "secrets,spelling", "with-tests": true }, {}).phases).toEqual([
      "config",
      "format",
      "structure",
      "docs",
      "lint",
      "hooks",
      "gen",
      "typecheck",
      "catalogues",
      "commits",
      "tiers",
      "deps",
      "build",
      "migrations",
      "test",
      "test-int",
    ]);
    expect(parseCheckOptions({ only: "test" }, {}).phases).toEqual(["test"]);
    expect(parseCheckOptions({ only: "test-int" }, {}).phases).toEqual(["test-int"]);
    // Without --with-tests neither tier runs (STA-3278: the integration tier is opt-in like the unit tier).
    expect(parseCheckOptions({}, {}).phases).not.toContain("test-int");
    expect(parseCheckOptions({ only: "build", "with-tests": true }, {}).phases).toEqual([
      "build",
      "test",
      "test-int",
    ]);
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
