/**
 * Stackra file contract:
 * Purpose: unit tests of `SEED_PACK_COMMAND`: `--check` reports each profile without loading a runner; a run plans the
 *          profile against the runner's state and writes only new and changed seed-owned records, never a record a
 *          tenant changed, then runs the member's seeders of the profile (STA-1709); a missing product is a usage error.
 *          On dev (STA-3299, review H1) the address is resolved before anything connects: a found one is set for the
 *          records' runner calls and handed to the seeders with its line printed once; with none it answers 1 with one
 *          line and loads no runner; a shell variable is named and handed on as it is.
 * Boundary: test only; a throwaway pack in the OS temp directory, a fake runner and a fake process runner, so no
 *           database is touched and nothing is built. The shell's database variables are stubbed.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0325 (decision 7); config-model section 6; STA-3299.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { SEED_PACK_COMMAND } from "#node/constants/seed-pack-command.constant";
import { CliUsageError } from "#node/errors/cli-usage.error";
import { captureIo } from "#node/functions/capture-io.function";
import { devDatabaseAddress } from "#node/functions/dev-database-address.function";
import { loadSeedRunner } from "#node/functions/load-seed-runner.function";
import { runProcess } from "#node/functions/run-process.function";
import type { CliContext } from "#node/types/cli-context.type";

vi.mock("#node/functions/load-seed-runner.function", () => ({ loadSeedRunner: vi.fn() }));
vi.mock("#node/functions/run-process.function", () => ({ runProcess: vi.fn() }));
// The real lookup, wrapped so one case can make it find the engine's address without an engine.
vi.mock("#node/functions/dev-database-address.function", async (importOriginal) => {
  const actual = await importOriginal<{ devDatabaseAddress: typeof devDatabaseAddress }>();
  return { devDatabaseAddress: vi.fn(actual.devDatabaseAddress) };
});

const seedState = vi.fn();
const applySeed = vi.fn();
let root: string;

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "stackra-cli-"));
  const pack = join(root, "seed-packs/commerce");
  mkdirSync(join(pack, "profiles/minimal"), { recursive: true });
  mkdirSync(join(pack, "profiles/demo"), { recursive: true });
  writeFileSync(
    join(pack, "seed-pack.yaml"),
    "key: seed-pack:commerce\nproduct: commerce\nversion: 1.0.0\n",
  );
  writeFileSync(
    join(pack, "profiles/minimal/returns.yaml"),
    "kind: settings\nkey: returns\nrows:\n  - id: refund-window-days\n    answer: COM-160\n    value: 14\n",
  );
  writeFileSync(
    join(pack, "profiles/minimal/fees.yaml"),
    "kind: rule-set\nkey: rule-set:commerce:cod\nrows:\n  - id: fee\n    answer: COM-119\n    value: 0\n",
  );
  writeFileSync(
    join(pack, "profiles/demo/store.yaml"),
    "kind: brand-kit\nkey: brand-kit:demo\nrows:\n  - id: name\n    answer: OS-17\n    value: Demo\n",
  );
  mkdirSync(join(root, "services/commerce"), { recursive: true });
  seedState.mockReset();
  applySeed.mockReset();
  vi.mocked(loadSeedRunner).mockReset();
  vi.mocked(loadSeedRunner).mockResolvedValue({ seedState, applySeed });
  vi.mocked(runProcess).mockReset();
  vi.mocked(runProcess).mockResolvedValue(0);
  vi.stubEnv("STACKRA_ENVIRONMENT", undefined);
  vi.stubEnv("DATABASE_DIRECT_URL", undefined);
  vi.stubEnv("DATABASE_URL", undefined);
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
  vi.unstubAllEnvs();
});

/** Gives the member a seed entry, so the seeders run after the records. */
function withSeedEntry(): void {
  mkdirSync(join(root, "services/commerce/.stackra/entry"), { recursive: true });
  writeFileSync(join(root, "services/commerce/.stackra/entry/seed.ts"), "");
}

const run = (positionals: readonly string[], values: CliContext["values"] = {}) => {
  const { io, output } = captureIo();
  const code = SEED_PACK_COMMAND.run({
    cwd: join(root, "services/commerce"),
    io,
    values,
    positionals,
    rest: [],
    cli: async () => 0,
  });
  return { code, output };
};

describe("SEED_PACK_COMMAND", () => {
  it("checks the pack and reports each profile without a runner", async () => {
    const { code, output } = run(["commerce"], { check: true });
    expect(await code).toBe(0);
    expect(output()).toContain("seed-pack:commerce@1.0.0: valid");
    expect(output()).toContain("minimal  2 records, 2 rows");
    expect(output()).toContain("demo  3 records, 3 rows");
    expect(loadSeedRunner).not.toHaveBeenCalled();
  });

  it("writes new records and keeps the ones a tenant changed", async () => {
    seedState.mockResolvedValue([
      { kind: "settings", key: "returns", owner: "tenant", hash: "edited" },
    ]);
    applySeed.mockResolvedValue({
      written: ["rule-set:rule-set:commerce:cod", "brand-kit:brand-kit:demo"],
    });
    const { code, output } = run(["commerce"], { profile: "demo", env: "preview" });
    expect(await code).toBe(0);
    expect(seedState).toHaveBeenCalledWith({
      cwd: join(root, "services/commerce"),
      environment: "preview",
      pack: "seed-pack:commerce",
    });
    const call = applySeed.mock.calls[0]?.[0] as {
      records: { key: string }[];
      profile: string;
      version: string;
    };
    expect(call.profile).toBe("demo");
    expect(call.version).toBe("1.0.0");
    expect(call.records.map((record) => record.key)).toEqual([
      "rule-set:commerce:cod",
      "brand-kit:demo",
    ]);
    expect(output()).toContain("2 new, 0 updated, 0 current, 1 kept");
    // then the member's seeders of the same profile (STA-1709); this member has none
    expect(output()).toContain("db seed (preview): no seeders");
  });

  it("refuses on dev with one line when no dev session runs, before any runner loads", async () => {
    // The temp member has no dev facts and no generated database, so neither source has an address.
    const { code, output } = run(["commerce"]);
    expect(await code).toBe(1);
    expect(output()).toBe(
      "db (dev): no dev database is running: start `stackra dev`, or set DATABASE_URL\n",
    );
    expect(loadSeedRunner).not.toHaveBeenCalled();
  });

  it("sets a found dev address for the records and hands it to the seeders, printing it once", async () => {
    withSeedEntry();
    vi.mocked(devDatabaseAddress).mockReturnValueOnce({
      found: true,
      line: "db (dev): database from the running engine: postgresql://***@127.0.0.1:9500/shop",
      env: { DATABASE_URL: "postgresql://shop:engine-pw@127.0.0.1:9500/shop" },
    });
    let seen: string | undefined;
    seedState.mockImplementation(() => {
      seen = process.env["DATABASE_URL"];
      return Promise.resolve([]);
    });
    applySeed.mockResolvedValue({ written: [] });
    const { code, output } = run(["commerce"]);
    expect(await code).toBe(0);
    expect(seen).toBe("postgresql://shop:engine-pw@127.0.0.1:9500/shop");
    expect(process.env["DATABASE_URL"]).toBeUndefined();
    expect(output().split("database from the running engine")).toHaveLength(2);
    expect(output()).not.toContain("engine-pw");
    expect(devDatabaseAddress).toHaveBeenCalledTimes(1);
    // The seed entry gets the same address in its own environment.
    expect(vi.mocked(runProcess).mock.calls[1]?.[0].env).toEqual({
      STACKRA_ENVIRONMENT: "dev",
      DATABASE_URL: "postgresql://shop:engine-pw@127.0.0.1:9500/shop",
    });
  });

  it("names a set shell variable on dev and hands nothing on", async () => {
    vi.stubEnv("DATABASE_URL", "postgres://app:shell-pw@127.0.0.1:5432/shop");
    seedState.mockResolvedValue([]);
    applySeed.mockResolvedValue({ written: [] });
    const { code, output } = run(["commerce"]);
    expect(await code).toBe(0);
    expect(output()).toContain(
      "db (dev): database from DATABASE_URL in the shell: postgres://***@127.0.0.1:5432/shop",
    );
    expect(output()).not.toContain("shell-pw");
    expect(seedState).toHaveBeenCalledOnce();
  });

  it("refuses a missing product", async () => {
    await expect(run([]).code).rejects.toThrow(CliUsageError);
  });
});
