/**
 * Stackra file contract:
 * Purpose: `GET /readyz` end to end on a real Postgres, as the generated probe route answers it: the real server
 *          `createApp`'s `probe("GET", "/readyz")` over the database package's own `DatabaseHealthIndicatorDriver`,
 *          this service's `MigrationsHealthIndicatorDriver` and its `PipelineHealthIndicatorDriver`. Ready (200
 *          `{"status":"ready"}`) after the member's migrations ran; not ready (503 `{"status":"not_ready"}`, the
 *          bare body of ADR 0091's probe rule 5, with no check's name or detail) when the migration ledger is dirty,
 *          when the pipeline refuses, and when the database stops answering; ready again each time it is put back.
 *          It also proves the generated wiring binds both of this service's indicators as contributions, so the
 *          runtime's `getAll(HealthIndicator)` finds them with no hand wiring.
 * Boundary: integration tier (`.int`, `stackra test --tier int`, Docker). The migrations are the compiled files gen writes
 *           for this member, applied by the same runner `stackra db migrate` calls. Row-level role probing is off
 *           (`rowSecurity: false`), as the test connects as the container's superuser. The pipeline check runs the
 *           real `ActionPipeline` over the service's testing module. Only `Date` is faked, to step past the
 *           readiness cache (`READINESS_CACHE_MS`) between rounds; timers and I/O stay real.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0182 (test tiers); ADR 0091 (amendments of 2026-12-05 and
 *                     2026-12-07: the probe routes, a service's own readiness checks); ADR 0457; STA-2877.
 */
import { fileURLToPath } from "node:url";

import { createApp } from "@stackra/app/server";
import type { ServerApp } from "@stackra/app/server";
import { Module } from "@stackra/container";
import type { Container, Wiring } from "@stackra/container";
import { createTestingModule } from "@stackra/container/testing";
import { Duration } from "@stackra/contracts";
import type { HealthIndicator } from "@stackra/contracts";
import { DatabaseConfig } from "@stackra/database";
import type { Database } from "@stackra/database";
import { DatabaseHealthIndicatorDriver, migrate } from "@stackra/database/node";
import { usePostgres } from "@stackra/database/testing";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { MigrationsHealthIndicatorDriver } from "#modules/health/drivers/migrations-health-indicator.driver";
import { PipelineHealthIndicatorDriver } from "#modules/health/drivers/pipeline-health-indicator.driver";
import { HealthModule } from "#stackra/module";
import { wiring as generated } from "#stackra/wiring";

/** The member's folder, where `.stackra/migrations` lives. */
const memberRoot = fileURLToPath(new URL("../../../../../", import.meta.url));

// An empty migration list: the container starts bare and the real runner applies the compiled files.
const postgres = usePostgres({ migrations: [] });

/** Runs `sql` as the container's user. */
const run = (sql: string) => postgres.database.em().execute(sql);

/** A bare module for the probe app: the indicators come in through `health`, so it binds nothing itself. */
class ProbeModule extends Module({}) {}

/** The probe app's wiring: one empty module, so `getAll(HealthIndicator)` adds nothing to the given indicators. */
const probeWiring: Wiring = {
  member: "health",
  root: ProbeModule,
  modules: { health: { exports: [], dependsOn: [], type: ProbeModule } },
  bindings: [],
};

describe("GET /readyz over the health service's indicators", () => {
  let app: ServerApp;
  let testing: Awaited<ReturnType<ReturnType<typeof createTestingModule>["compile"]>>;
  let pipelineWorks = true;
  let databaseDown = false;

  /** The probe's answer to one GET of `/readyz`, after stepping past the cached round. */
  async function readyz(): Promise<unknown> {
    vi.setSystemTime(Date.now() + 60_000);
    return app.probe("GET", "/readyz");
  }

  beforeAll(async () => {
    process.env["DATABASE_DIRECT_URL"] = postgres.url;
    await migrate({ cwd: memberRoot, environment: "dev" });
    testing = await createTestingModule(HealthModule).useDrivers("memory").compile();
    // The real database, until a test makes it refuse every connection with an error whose text must never leave.
    const database = {
      em: () => {
        if (databaseDown)
          throw new Error("connect ECONNREFUSED postgres://admin:hunter2@db.internal:5432");
        return postgres.database.em();
      },
    } as unknown as Database;
    const config = Object.assign(new DatabaseConfig(), {
      health: { timeout: Duration.seconds(2), critical: true, rowSecurity: false },
    });
    // The pipeline check runs in a request container; `pipelineWorks` lets a test make it refuse.
    const container = {
      forRequest: () => {
        if (!pipelineWorks) throw new Error("pipeline refused");
        return testing;
      },
    } as unknown as Container;
    const health: HealthIndicator[] = [
      new DatabaseHealthIndicatorDriver(database, config),
      new MigrationsHealthIndicatorDriver(database),
      new PipelineHealthIndicatorDriver(container),
    ];
    app = await createApp(ProbeModule, { wiring: probeWiring, health });
    // Only now, so the container start and the migrations run on the real clock.
    vi.useFakeTimers({ toFake: ["Date"] });
  }, 180_000);

  afterEach(() => {
    pipelineWorks = true;
    databaseDown = false;
  });

  afterAll(async () => {
    vi.useRealTimers();
    await app?.close();
    await testing?.close();
  });

  /** Gen binds both of this service's indicators, beside the packages', as contributions `getAll` lists. */
  it("is wired: the generated wiring binds the migrations and pipeline indicators", () => {
    const bound = (generated.bindings ?? []).map((binding) => binding.provide);
    expect(bound).toContain(MigrationsHealthIndicatorDriver);
    expect(bound).toContain(PipelineHealthIndicatorDriver);
    expect(bound).toContain(DatabaseHealthIndicatorDriver);
  });

  /** Everything works: 200 and the bare ready body. */
  it("answers 200 ready after the migrations ran", async () => {
    expect(await readyz()).toEqual({ status: 200, body: { status: "ready" } });
  });

  /** A dirty ledger makes the service not ready, and the body names nothing. */
  it("answers 503 not_ready when the ledger is dirty, then 200 once it is put back", async () => {
    await run("update schema_migrations set dirty = true");
    try {
      const answer = await readyz();
      expect(answer).toEqual({ status: 503, body: { status: "not_ready" } });
      expect(JSON.stringify(answer)).not.toMatch(/dirty|version|schema_migrations|migrations/);
    } finally {
      await run("update schema_migrations set dirty = false");
    }
    expect(await readyz()).toEqual({ status: 200, body: { status: "ready" } });
  });

  /** A pipeline that cannot run a call makes the service not ready. */
  it("answers 503 not_ready when the pipeline refuses", async () => {
    pipelineWorks = false;
    expect(await readyz()).toEqual({ status: 503, body: { status: "not_ready" } });
    pipelineWorks = true;
    expect(await readyz()).toEqual({ status: 200, body: { status: "ready" } });
  });

  /** A database that stops answering is the readiness probe's whole reason: not ready, and the answer still arrives. */
  it("answers 503 not_ready once the database stops answering, leaking none of the error", async () => {
    databaseDown = true;
    const answer = await readyz();
    expect(answer).toEqual({ status: 503, body: { status: "not_ready" } });
    expect(JSON.stringify(answer)).not.toMatch(/ECONN|hunter2|admin|postgres:\/\//i);
    databaseDown = false;
    expect(await readyz()).toEqual({ status: 200, body: { status: "ready" } });
  });

  /** Liveness never looks at a dependency. */
  it("answers /healthz 200 up even while the database is down", async () => {
    databaseDown = true;
    expect(await app.probe("GET", "/healthz")).toEqual({ status: 200, body: { status: "up" } });
  });
});
