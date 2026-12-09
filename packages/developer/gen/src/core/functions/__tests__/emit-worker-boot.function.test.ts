/**
 * Stackra file contract:
 * Purpose: unit tests of `emitWorkerBoot`: the notes Workers service's `.stackra/gen/boot.worker.ts` connects the legal
 *          holds, the sequence time zone and the visibility resolver, then `HyperdriveDatabaseDriver.connect` with the
 *          config's Hyperdrive binding (the selected binding as the fallback), its timeouts, the pre-compiled entity
 *          functions when the Workers export wrote them (STA-3765) and the engine's
 *          subscribers (the outbox writer last; `TenantRequiredSubscriber` with `@stackra/tenancy`, STA-2829), then the
 *          native-write watcher, the bus and the inbox; it never connects `PostgresDatabaseDriver`, reads
 *          `process.env`, starts a relay loop or takes a shutdown signal; a service with nothing to connect, or
 *          no Workers target, gets no file. The dev-only gate (STA-3793): the boot takes the invocation and asks
 *          `workerDevRun` once; PGlite's one session (`singleSession`) and every dev seed (the scope root, the dev
 *          scope or tenant, the dev owner) are reached only through its answer, inside one `hyperdriveInvocation`, so
 *          a boot that is not the local dev run never seeds; the module seeders and their list (`#stackra/seeders`,
 *          which imports `./testing` entries) never enter the Worker; a service without `@stackra/iam` gets the gate
 *          for the session only.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (decisions 1, 3 and 4); STA-2829; STA-3793.
 */
import { describe, expect, it } from "@stackra/testing";

import { WORKER_NOTES_IR } from "#core/__tests__/fixtures/worker-notes-ir.fixture";
import { emitWorkerBoot } from "#core/functions/emit-worker-boot.function";

/** The text from the dev gate to the end of `boot`. */
const gated = (boot: string): string => boot.slice(boot.indexOf("  if (devRun !== undefined)"));

/** The text of `boot` before the dev gate. */
const ungated = (boot: string): string =>
  boot.slice(0, boot.indexOf("  if (devRun !== undefined)"));

describe(emitWorkerBoot, () => {
  const content = emitWorkerBoot(WORKER_NOTES_IR) ?? "";

  it("connects Hyperdrive with the config's binding, timeouts and the engine's subscribers", () => {
    expect(content).toContain(
      'import { HyperdriveDatabaseDriver } from "@stackra/database/worker";',
    );
    expect(content).toContain(
      'import { type WorkerInvocation, workerDevRun } from "@stackra/app/worker";',
    );
    expect(content).toContain("  await HyperdriveDatabaseDriver.connect({");
    expect(content).toContain('    binding: config?.hyperdrive.binding ?? "HYPERDRIVE",');
    // MikroORM's entity functions, compiled in Node by the CLI's Workers export (STA-3765)
    expect(content).toContain('import compiledFunctions from "./orm-functions.worker";');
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
    expect(content).toContain(
      "export async function boot(container: Container, invocation: WorkerInvocation): Promise<void> {",
    );
  });

  it("keeps a dev run on PGlite to one session, only through the dev gate (STA-3793)", () => {
    expect(content).toContain("  const devRun = workerDevRun(invocation.env);");
    expect(content).toContain(
      "    ...(devRun?.singleSession === true ? { singleSession: true } : {}),",
    );
    // the gate is asked once, before the driver connects
    expect(content.match(/workerDevRun\(/g)).toHaveLength(1);
    expect(content.indexOf("workerDevRun(invocation.env)")).toBeLessThan(
      content.indexOf("await HyperdriveDatabaseDriver.connect("),
    );
    // nothing to seed for a service without @stackra/iam
    expect(content).not.toContain("if (devRun !== undefined)");
    // no seeding invocation either: neither its import nor a call (the driver comment names it in every boot)
    expect(content).toContain(
      'import { HyperdriveDatabaseDriver } from "@stackra/database/worker";',
    );
    expect(content).not.toContain("hyperdriveInvocation(");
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

  describe("the dev seeding of the local stackra dev run (STA-3793)", () => {
    /** A minimal seeder of the notes module, as discovery reads one. */
    const seeder = {
      name: "NotesMinimalSeeder",
      kind: "seeder",
      module: "notes",
      file: "src/modules/notes/database/seeders/minimal.seeder.ts",
      importPath: "#modules/notes/database/seeders/minimal.seeder",
      options: {},
      deps: [],
      facets: [],
      methods: ["run"],
      refusals: [],
      statics: {},
      traits: [],
    } as const;
    /** The notes service with `names` declared, and the seeder above when `withSeeder`. */
    const devIr = (withSeeder: boolean, ...names: string[]): typeof WORKER_NOTES_IR => ({
      ...WORKER_NOTES_IR,
      packages: [...(WORKER_NOTES_IR.packages ?? []), ...names],
      classes: [...WORKER_NOTES_IR.classes, ...(withSeeder ? [seeder] : [])],
    });

    it("seeds the dev tenant and the dev owner inside the gate, in one invocation's connections", () => {
      const boot =
        emitWorkerBoot(devIr(false, "@stackra/iam", "@stackra/scope", "@stackra/tenancy")) ?? "";
      expect(boot).toContain('import { seedDevOwner } from "@stackra/iam";');
      expect(boot).toContain('import { seedScopeRoot } from "@stackra/scope/node";');
      expect(boot).toContain(
        'import { seedDevTenant, TenantRequiredSubscriber } from "@stackra/tenancy/node";',
      );
      expect(boot).toContain(
        'import { devSignInScope, devSignInUser } from "@stackra/app/server";',
      );
      expect(boot).toContain(
        'import { HyperdriveDatabaseDriver, hyperdriveInvocation } from "@stackra/database/worker";',
      );
      expect(boot).toContain(
        [
          "  if (devRun !== undefined)",
          "    await hyperdriveInvocation(async () => {",
          "      // stackra dev only: the seeded dev user holds owner at the root (STA-2810); devSignInUser answers no one in",
          "      // any other environment, and a deployment carrying the dev issuer's keys never boots.",
          "      const devUser = devSignInUser(container);",
        ].join("\n"),
      );
      expect(boot).toContain(
        "        const devScope = await seedDevTenant(container, devRoot, devId);",
      );
      expect(boot).toContain("        await seedDevOwner(container, devUser, devRoot, devScope);");
      // after the bus and the inbox, as the engine boot seeds
      expect(boot.indexOf("  container.get(InboxService).connect(container);")).toBeLessThan(
        boot.indexOf("  if (devRun !== undefined)"),
      );
    });

    it("seeds a scope node without tenancy, and at the root without @stackra/scope", () => {
      const scoped = emitWorkerBoot(devIr(false, "@stackra/iam", "@stackra/scope")) ?? "";
      expect(scoped).toContain(
        'import { seedScopeNode, seedScopeRoot } from "@stackra/scope/node";',
      );
      expect(scoped).toContain(
        '        const devScope = await seedScopeNode(container, devRoot, { id: devId, label: "dev", name: "Dev scope" });',
      );
      expect(scoped).not.toContain("seedDevTenant");
      const rooted = emitWorkerBoot(devIr(false, "@stackra/iam")) ?? "";
      expect(rooted).toContain(
        "      if (devUser !== undefined) await seedDevOwner(container, devUser);",
      );
      expect(rooted).not.toContain("seedScopeRoot");
    });

    it("never runs the module seeders or imports their list, which holds ./testing entries", () => {
      const boot = emitWorkerBoot(devIr(true, "@stackra/iam")) ?? "";
      for (const forbidden of ["runDevSeeders", "#stackra/seeders", "runningEnvironment"])
        expect(boot).not.toContain(forbidden);
      // the dev owner still seeds through the gate
      expect(boot).toContain("      const devUser = devSignInUser(container);");
      // a seeder without @stackra/iam seeds nothing in the Worker
      expect(emitWorkerBoot(devIr(true)) ?? "").not.toContain("if (devRun !== undefined)");
    });

    it("never seeds outside the gate, so a boot that is not the local dev run never seeds", () => {
      const boot =
        emitWorkerBoot(devIr(true, "@stackra/iam", "@stackra/scope", "@stackra/tenancy")) ?? "";
      // one gate, its answer from workerDevRun alone
      expect(boot.match(/if \(devRun !== undefined\)/g)).toHaveLength(1);
      expect(boot).toContain("  const devRun = workerDevRun(invocation.env);");
      expect(boot).not.toMatch(/devRun = (?!workerDevRun\(invocation\.env\))/);
      for (const call of [
        "devSignInUser(container)",
        "devSignInScope(container)",
        "seedScopeRoot(container)",
        "seedDevTenant(container",
        "seedDevOwner(container",
        "hyperdriveInvocation(",
      ]) {
        expect(ungated(boot)).not.toContain(call);
        expect(gated(boot)).toContain(call);
      }
      // the gated block is the boot's last step: it closes the invocation and then boot itself
      expect(gated(boot).trimEnd().endsWith("    });\n}")).toBe(true);
    });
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
