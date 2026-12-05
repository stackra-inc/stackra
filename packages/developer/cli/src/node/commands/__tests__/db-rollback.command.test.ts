/**
 * Stackra file contract:
 * Purpose: unit tests of `DbRollbackCommand` on the console: it reverts the last batch on dev, preview and test and
 *          lists it (the `--json` data), and refuses staging and production with exit 1 before the runner loads. On
 *          dev without a database variable and with no dev session running it fails with the one STA-3299 line before
 *          the runner loads.
 * Boundary: test only; the runner is a fake, so no database is touched. The shell's database variables are stubbed:
 *           set for the reverting cases, unset for the dev-session case, so the machine's own never leak in.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0159 (2026-10-23 and 2026-10-24 notes); ADR 0506; STA-1966; STA-3299.
 */
import { runCommandForTest } from "@stackra/console/testing";
import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { DbRollbackCommand } from "#node/commands/db-rollback.command";
import { loadDatabaseRunner } from "#node/functions/load-database-runner.function";

vi.mock("#node/functions/load-database-runner.function", () => ({ loadDatabaseRunner: vi.fn() }));

const rollback = vi.fn();

beforeEach(() => {
  rollback.mockReset();
  vi.mocked(loadDatabaseRunner).mockReset();
  vi.mocked(loadDatabaseRunner).mockResolvedValue({ migrate: vi.fn(), rollback });
  // A set variable always wins, so the dev cases never look for a running dev session.
  vi.stubEnv("DATABASE_DIRECT_URL", undefined);
  vi.stubEnv("DATABASE_URL", "postgres://app:pw@127.0.0.1:5432/shop");
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("DbRollbackCommand", () => {
  it.each(["dev", "preview", "test"])("reverts the last batch on %s", async (env) => {
    rollback.mockResolvedValue({ reverted: ["0002_add_status", "0001_create_orders"] });
    const result = await runCommandForTest([DbRollbackCommand], ["db:rollback", "--env", env]);
    expect(result.exitCode).toBe(0);
    expect(rollback).toHaveBeenCalledWith({ cwd: "/work", environment: env });
    expect(result.stdout).toContain("reverted 2");
    expect(result.stdout).toContain("0001_create_orders");
  });

  it("says so when there is nothing to revert, and returns the names under --json", async () => {
    rollback.mockResolvedValue({ reverted: [] });
    const text = await runCommandForTest([DbRollbackCommand], ["db:rollback", "--env", "dev"]);
    expect(text.exitCode).toBe(0);
    expect(text.stdout).toContain("nothing to revert");
    const json = await runCommandForTest(
      [DbRollbackCommand],
      ["db:rollback", "--env", "dev", "--json"],
    );
    expect(json.json).toEqual({ ok: true, data: { environment: "dev", reverted: [] } });
  });

  it("fails on dev with the one line when no variable is set and no dev session runs", async () => {
    vi.stubEnv("DATABASE_URL", undefined);
    // `/work` has no generated database and no dev facts, so neither the facts nor the engine has an address.
    // `--json` gives the error's message as it is; the terminal draws the same one line in the error box.
    const result = await runCommandForTest(
      [DbRollbackCommand],
      ["db:rollback", "--env", "dev", "--json"],
    );
    expect(result.exitCode).toBe(1);
    const { error } = result.json as { error: { message: string; why?: string } };
    expect(error.message).toBe(
      "db (dev): no dev database is running: start `stackra dev`, or set DATABASE_URL",
    );
    expect(error.why).toBeUndefined();
    expect(loadDatabaseRunner).not.toHaveBeenCalled();
  });

  it.each(["staging", "production"])(
    "refuses %s with exit 1 without loading the runner",
    async (env) => {
      const result = await runCommandForTest(
        [DbRollbackCommand],
        ["db:rollback", "--env", env, "--json"],
      );
      expect(result.exitCode).toBe(1);
      const { error } = result.json as { error: { message: string; why: string } };
      expect(error.message).toContain(`refused on ${env}`);
      expect(error.why).toContain("production rolls forward");
      expect(loadDatabaseRunner).not.toHaveBeenCalled();
    },
  );
});
