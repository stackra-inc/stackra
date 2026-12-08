/**
 * Stackra file contract:
 * Purpose: unit tests of `emitWorkerBoot`: the notes Workers service's `.stackra/gen/boot.worker.ts` connects the legal
 *          holds, the sequence time zone and the visibility resolver, then `HyperdriveDatabaseDriver.connect` with the
 *          config's Hyperdrive binding (the selected binding as the fallback), its timeouts, the pre-compiled entity
 *          functions when the Workers export wrote them (STA-3765) and the engine's
 *          subscribers (the outbox writer last; `TenantRequiredSubscriber` with `@stackra/tenancy`, STA-2829), then the
 *          native-write watcher, the bus and the inbox; it never connects `PostgresDatabaseDriver`, reads
 *          `process.env`, starts a relay loop, seeds or takes a shutdown signal; a service with nothing to connect, or
 *          no Workers target, gets no file.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (decisions 1, 3 and 4); STA-2829.
 */
import { describe, expect, it } from "@stackra/testing";

import { WORKER_NOTES_IR } from "#core/__tests__/fixtures/worker-notes-ir.fixture";
import { emitWorkerBoot } from "#core/functions/emit-worker-boot.function";

describe(emitWorkerBoot, () => {
  const content = emitWorkerBoot(WORKER_NOTES_IR) ?? "";

  it("connects Hyperdrive with the config's binding, timeouts and the engine's subscribers", () => {
    expect(content).toContain(
      'import { HyperdriveDatabaseDriver } from "@stackra/database/worker";',
    );
    expect(content).toContain("  await HyperdriveDatabaseDriver.connect({");
    expect(content).toContain('    binding: config?.hyperdrive.binding ?? "HYPERDRIVE",');
    // MikroORM's entity functions, compiled in Node by the CLI's Workers export (STA-3765)
    expect(content).toContain('import compiledFunctions from "./orm-functions.worker.mjs";');
    expect(content).toContain(
      "    ...(compiledFunctions === undefined ? {} : { compiledFunctions }),",
    );
    expect(content).toContain(
      "    ...(config === undefined ? {} : { timeouts: config.timeouts }),",
    );
    expect(content).toContain(
      "    subscribers: [new HoldSubscriber(), new StampSubscriber(), new AppendOnlySubscriber(), container.get(OutboxWriterService)],",
    );
    expect(content).toContain("  connectNativeWriteWatcher(container.get(OutboxWriterService));");
    expect(content).toContain("  bus.connect(container);");
    expect(content).toContain("  container.get(InboxService).connect(container);");
    expect(content).toContain("export async function boot(container: Container): Promise<void> {");
  });

  it("adds TenantRequiredSubscriber for a service with @stackra/tenancy, and no dev tenant (STA-2829)", () => {
    const owned = emitWorkerBoot({
      ...WORKER_NOTES_IR,
      packages: [...(WORKER_NOTES_IR.packages ?? []), "@stackra/tenancy"],
    });
    expect(owned).toContain('import { TenantRequiredSubscriber } from "@stackra/tenancy/node";');
    expect(owned).toContain(
      "    subscribers: [new HoldSubscriber(), new StampSubscriber(), new AppendOnlySubscriber(), new TenantRequiredSubscriber(), container.get(OutboxWriterService)],",
    );
    expect(owned).not.toContain("seedDevTenant");
    expect(content).not.toContain("TenantRequiredSubscriber");
  });

  it("never does what a Worker must not", () => {
    for (const forbidden of [
      "PostgresDatabaseDriver",
      "databaseUrl",
      "process.env",
      ".work(",
      "runDevSeeders",
      "devSignInUser",
      "options.signal",
      "QueueWorkerService",
      "@stackra/app/server",
    ])
      expect(content).not.toContain(forbidden);
    expect(content).toContain(" * Runtime: worker");
  });

  it("writes nothing with nothing to connect or without a Workers target", () => {
    expect(
      emitWorkerBoot({
        ...WORKER_NOTES_IR,
        packages: [],
        runwayConfig: { production: {}, staging: {} },
      }),
    ).toBeUndefined();
    const { workers: _workers, ...engineOnly } = WORKER_NOTES_IR;
    expect(emitWorkerBoot(engineOnly)).toBeUndefined();
  });
});
