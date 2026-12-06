/**
 * Stackra file contract:
 * Purpose: unit tests of the direct-connection guard in `openMigrationSession` and `openSeedSession` (ADR 0542 decision
 *          3): a Hyperdrive or pooler URL in `DATABASE_DIRECT_URL` is refused with a `RangeError` before anything
 *          connects or reads a migration file, by the shipped pooled hosts or by the ones the caller passes.
 * Boundary: test only; the URLs are made up and nothing connects (the guard runs before MikroORM starts).
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (decision 3).
 */
import { afterEach, describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { openMigrationSession } from "#node/functions/open-migration-session.function";
import { openSeedSession } from "#node/functions/open-seed-session.function";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("openMigrationSession and openSeedSession", () => {
  it("refuse a Hyperdrive connection string by the shipped pooled hosts", async () => {
    vi.stubEnv("DATABASE_DIRECT_URL", "postgres://app:secret@abc.hyperdrive.local:5432/app");
    const run = vi.fn();
    await expect(openMigrationSession("/nowhere", run)).rejects.toThrow(RangeError);
    await expect(openSeedSession(run)).rejects.toThrow(RangeError);
    expect(run).not.toHaveBeenCalled();
  });

  it("refuse a pooler option and the caller's own pooled hosts", async () => {
    const run = vi.fn();
    vi.stubEnv("DATABASE_DIRECT_URL", "postgres://app:secret@db.internal/app?pgbouncer=true");
    await expect(openMigrationSession("/nowhere", run)).rejects.toThrow("pgbouncer");
    vi.stubEnv("DATABASE_DIRECT_URL", "postgres://app:secret@pool.example.net/app");
    await expect(openSeedSession(run, [".example.net"])).rejects.toThrow("pool.example.net");
    expect(run).not.toHaveBeenCalled();
  });
});
