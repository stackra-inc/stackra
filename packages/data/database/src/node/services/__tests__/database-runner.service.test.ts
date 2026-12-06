/**
 * Stackra file contract:
 * Purpose: unit tests of `DatabaseRunner`'s config seam (ADR 0542 decision 3): the configured
 *          `database.hyperdrive.pooledHosts` reach every runner function it calls (`migrate`, `rollback`,
 *          `seedState`), so an operator's own pooled host is refused like the shipped `.hyperdrive.local`; a runner
 *          built with no config passes none, and the session falls back to the shipped default.
 * Boundary: test only. The runner functions are mocked, so nothing connects and no migration file is read.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0269 (tests import @stackra/testing); ADR 0542 (decision 3).
 */
import { buildConfig } from "@stackra/config";
import { beforeEach, describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { DatabaseConfig } from "#config/database.config";
import { migrate } from "#node/functions/migrate.function";
import { rollback } from "#node/functions/rollback.function";
import { seedState } from "#node/functions/seed-state.function";
import { DatabaseRunner } from "#node/services/database-runner.service";

vi.mock("#node/functions/migrate.function", () => ({
  migrate: vi.fn(async () => ({ applied: [] })),
}));
vi.mock("#node/functions/rollback.function", () => ({
  rollback: vi.fn(async () => ({ reverted: [] })),
}));
vi.mock("#node/functions/seed-state.function", () => ({ seedState: vi.fn(async () => []) }));

/** The member and environment every call targets; made up. */
const TARGET = { cwd: "apps/api", environment: "dev" };

beforeEach(() => {
  vi.mocked(migrate).mockClear();
  vi.mocked(rollback).mockClear();
  vi.mocked(seedState).mockClear();
});

describe("DatabaseRunner", () => {
  it("passes the configured pooled hosts to every runner function", async () => {
    const config = buildConfig(DatabaseConfig, {
      values: {
        hyperdrive: { binding: "HYPERDRIVE", connections: 4, pooledHosts: [".pool.example.net"] },
      },
    });
    const runner = new DatabaseRunner(config);
    await runner.migrate(TARGET);
    await runner.rollback(TARGET);
    await runner.seedState({ ...TARGET, pack: "seed-pack:example" });
    const pooledHosts = [".pool.example.net"];
    expect(migrate).toHaveBeenCalledWith({ ...TARGET, pooledHosts });
    expect(rollback).toHaveBeenCalledWith({ ...TARGET, pooledHosts });
    expect(seedState).toHaveBeenCalledWith({ ...TARGET, pack: "seed-pack:example", pooledHosts });
  });

  it("passes no pooled hosts without a config, so the sessions keep the shipped default", async () => {
    await new DatabaseRunner().migrate(TARGET);
    expect(migrate).toHaveBeenCalledWith(TARGET);
  });
});
