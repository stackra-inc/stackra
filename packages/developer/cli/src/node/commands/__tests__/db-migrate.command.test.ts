/**
 * Stackra file contract:
 * Purpose: unit tests of `DbMigrateCommand` on the console: it runs the member's runner with the environment, lists
 *          what it applied (the `--json` data), says so when nothing is pending, targets dev by default and refuses an
 *          unknown environment with exit 2 before the runner loads. On dev (STA-3299) it names the address's source
 *          in one line with the password hidden, hands a found address to the runner only while it runs, and with no
 *          dev session running fails with one line before the runner loads.
 * Boundary: test only; the runner is a fake, so no database is touched. The shell's database variables are stubbed,
 *           so the machine's own never leak in; the address lookup is the real one unless a case replaces it once.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0159 (decision 2 as amended); ADR 0506; STA-1966; STA-3299.
 */
import { runCommandForTest } from "@stackra/console/testing";
import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { DbMigrateCommand } from "#node/commands/db-migrate.command";
import { devDatabaseAddress } from "#node/functions/dev-database-address.function";
import { loadDatabaseRunner } from "#node/functions/load-database-runner.function";

vi.mock("#node/functions/load-database-runner.function", () => ({ loadDatabaseRunner: vi.fn() }));
// The real lookup, wrapped so one case can make it find the engine's address without an engine.
vi.mock("#node/functions/dev-database-address.function", async (importOriginal) => {
  const actual = await importOriginal<{ devDatabaseAddress: typeof devDatabaseAddress }>();
  return { devDatabaseAddress: vi.fn(actual.devDatabaseAddress) };
});

const migrate = vi.fn();

beforeEach(() => {
  migrate.mockReset();
  vi.mocked(loadDatabaseRunner).mockReset();
  vi.mocked(loadDatabaseRunner).mockResolvedValue({ migrate, rollback: vi.fn() });
  vi.stubEnv("STACKRA_ENVIRONMENT", undefined);
  // A set variable always wins, so the dev cases never look for a running dev session unless a case unsets it.
  vi.stubEnv("DATABASE_DIRECT_URL", undefined);
  vi.stubEnv("DATABASE_URL", "postgres://app:shell-pw@127.0.0.1:5432/shop");
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("DbMigrateCommand", () => {
  it("applies the pending migrations in the member's folder and lists them", async () => {
    migrate.mockResolvedValue({ applied: ["0001_create_orders", "0002_add_status"] });
    const result = await runCommandForTest([DbMigrateCommand], ["db:migrate", "--env", "staging"]);
    expect(result.exitCode).toBe(0);
    expect(loadDatabaseRunner).toHaveBeenCalledWith("/work");
    expect(migrate).toHaveBeenCalledWith({ cwd: "/work", environment: "staging" });
    expect(result.stdout).toContain("applied 2");
    expect(result.stdout).toContain("0002_add_status");
  });

  it("returns the environment and the applied names under --json", async () => {
    migrate.mockResolvedValue({ applied: ["0001_create_orders"] });
    const result = await runCommandForTest([DbMigrateCommand], ["db", "migrate", "--json"]);
    expect(result.json).toEqual({
      ok: true,
      data: { environment: "dev", applied: ["0001_create_orders"] },
    });
  });

  it("says so when nothing is pending", async () => {
    migrate.mockResolvedValue({ applied: [] });
    const result = await runCommandForTest(
      [DbMigrateCommand],
      ["db:migrate", "--env", "production"],
    );
    expect(result.exitCode).toBe(0);
    expect(result.stdout).toContain("no pending migrations");
  });

  it("names the shell's variable on dev in one line, with its password hidden", async () => {
    migrate.mockResolvedValue({ applied: [] });
    const result = await runCommandForTest([DbMigrateCommand], ["db:migrate"]);
    expect(result.exitCode).toBe(0);
    expect(result.stdout).toContain(
      "db (dev): database from DATABASE_URL in the shell: postgres://app:***@127.0.0.1:5432/shop",
    );
    expect(result.stdout).not.toContain("shell-pw");
  });

  it("prints no source line outside dev", async () => {
    migrate.mockResolvedValue({ applied: [] });
    const result = await runCommandForTest([DbMigrateCommand], ["db:migrate", "--env", "staging"]);
    expect(result.stdout).not.toContain("db (dev)");
  });

  it("hands a found dev address to the runner only while it runs", async () => {
    vi.stubEnv("DATABASE_URL", undefined);
    vi.mocked(devDatabaseAddress).mockReturnValueOnce({
      found: true,
      line: "db (dev): database from the running engine: postgresql://shop:***@127.0.0.1:9500/shop",
      env: { DATABASE_URL: "postgresql://shop:engine-pw@127.0.0.1:9500/shop" },
    });
    let seen: string | undefined;
    migrate.mockImplementation(() => {
      seen = process.env["DATABASE_URL"];
      return Promise.resolve({ applied: [] });
    });
    const result = await runCommandForTest([DbMigrateCommand], ["db:migrate"]);
    expect(result.exitCode).toBe(0);
    expect(seen).toBe("postgresql://shop:engine-pw@127.0.0.1:9500/shop");
    expect(process.env["DATABASE_URL"]).toBeUndefined();
    expect(result.stdout).toContain("database from the running engine");
    expect(result.stdout).not.toContain("engine-pw");
  });

  it("fails on dev with the one line when no variable is set and no dev session runs", async () => {
    vi.stubEnv("DATABASE_URL", undefined);
    // `/work` has no generated database and no dev facts, so neither the facts nor the engine has an address.
    // `--json` gives the error's message as it is; the terminal draws the same one line in the error box.
    const result = await runCommandForTest([DbMigrateCommand], ["db:migrate", "--json"]);
    expect(result.exitCode).toBe(1);
    const { error } = result.json as { error: { message: string; why?: string } };
    expect(error.message).toBe(
      "db (dev): no dev database is running: start `stackra dev`, or set DATABASE_URL",
    );
    expect(error.why).toBeUndefined();
    expect(loadDatabaseRunner).not.toHaveBeenCalled();
  });

  it("refuses an unknown environment with exit 2 and loads no runner", async () => {
    const result = await runCommandForTest([DbMigrateCommand], ["db:migrate", "--env", "qa"]);
    expect(result.exitCode).toBe(2);
    expect(result.stderr).toContain("unknown environment: qa");
    expect(loadDatabaseRunner).not.toHaveBeenCalled();
  });
});
