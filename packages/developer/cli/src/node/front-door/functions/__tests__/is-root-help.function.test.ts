/**
 * Stackra file contract:
 * Purpose: unit tests of `isRootHelp`: no words, `--help`, `-h` and `help` alone ask for the root page, each of them
 *          with `--all` too; a command, `--json`, `--version`, `--all` alone or twice, and two help words do not.
 * Boundary: test only; pure.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); amendment 2026-12-04 items A28 and A45; STA-2872 (`--all`).
 */
import { describe, expect, it } from "@stackra/testing";

import { isRootHelp } from "#node/front-door/functions/is-root-help.function";

describe("isRootHelp", () => {
  it("answers the bare line and each help word, alone or with --all", () => {
    for (const args of [
      [],
      ["--help"],
      ["-h"],
      ["help"],
      ["--help", "--all"],
      ["help", "--all"],
      ["--all", "-h"],
    ])
      expect(isRootHelp(args), args.join(" ")).toBe(true);
  });

  it("leaves every other line to the console", () => {
    for (const args of [
      ["gen"],
      ["help", "gen"],
      ["--help", "--json"],
      ["--version"],
      ["--all"],
      ["help", "--all", "--all"],
      ["help", "--help"],
    ])
      expect(isRootHelp(args), args.join(" ")).toBe(false);
  });
});
