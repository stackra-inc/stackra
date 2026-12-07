/**
 * Stackra file contract:
 * Purpose: unit tests of `SeedPackCommand` on the console: the product is a required argument, so a run without it is
 *          a usage error (exit 2) from the parser that names the missing argument, and `--help` shows `<product>` as
 *          required (F-21 of the 0.34.0 CLI test matrix: it was declared optional while the body required it).
 * Boundary: test only; the body never runs, so no seed pack is read and no database is touched.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0325 (decision 7); STA-3462.
 */
import { runCommandForTest } from "@stackra/console/testing";
import { describe, expect, it } from "@stackra/testing";

import { SeedPackCommand } from "#node/commands/seed-pack.command";

describe("SeedPackCommand", () => {
  it("refuses a run with no product as a usage error from the parser (F-21)", async () => {
    const result = await runCommandForTest([SeedPackCommand], ["seed-pack", "--check"], {
      cwd: "/repo",
    });
    expect(result.exitCode).toBe(2);
    expect(result.stderr).toContain("<product> is missing");
  });

  it("shows the product as a required argument in --help", async () => {
    const result = await runCommandForTest([SeedPackCommand], ["seed-pack", "--help"], {
      cwd: "/repo",
    });
    expect(result.exitCode).toBe(0);
    expect(result.stdout).toContain("<product>");
    expect(result.stdout).not.toContain("[<product>]");
  });
});
