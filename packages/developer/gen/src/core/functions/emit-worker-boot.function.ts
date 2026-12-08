/**
 * Stackra file contract:
 * Purpose: `emitWorkerBoot`, a Workers service's `#stackra/boot.worker` (`.stackra/gen/boot.worker.ts`): one
 *          `boot(container, invocation)` that `createWorkerService` runs once per isolate, connecting what needs the booted
 *          container in the engine boot's order (`emitBoot`): the record policies, the extension slots, the bound
 *          `HoldRegistry` and `SequenceTimeZone`, the visibility resolver, `HyperdriveDatabaseDriver.connect` with the
 *          bound `DatabaseConfig`'s Hyperdrive binding and session timeouts, MikroORM's pre-compiled entity functions
 *          (`./orm-functions.worker`, `WORKER_FILES.ormFunctions`: Workers forbid the `new Function` MikroORM
 *          builds them with, STA-3765) when that module has them, and the same subscribers (the legal-hold
 *          one, the `StampSubscriber`, the `AppendOnlySubscriber`, the trait subscribers, `TenantRequiredSubscriber`
 *          with `@stackra/tenancy` (STA-2829), the `EncryptedFieldsSubscriber` and the outbox writer) followed by the
 *          native-write watcher, `segments.connect`, `AutomationService#connect`, `EventBus#connect`, the live queries'
 *          refresh, `InboxService#connect` and `RelayInboxService#connect`. Then, in the local `stackra dev` run only
 *          (`workerDevRun` of `@stackra/app/worker` answers, STA-3793), the seeded dev user's owner snapshot the engine
 *          boot seeds in dev, inside one `hyperdriveInvocation` (`devOwnerBootLines`, the engine boot's own lines: the
 *          scope root, the dev scope or dev tenant, `seedDevOwner`). The module seeders stay out of the Worker: their
 *          list imports the packages' `./testing` entries, which a deployed bundle must never carry, so `stackra dev`
 *          runs them in Node over the direct URL before the Worker starts. A dev run on PGlite (`singleSession`)
 *          connects the Hyperdrive driver on one session per invocation, a nested `requiresNew` transaction a
 *          savepoint on it, since PGlite serves one session and a second connection would wait on the first forever.
 * Boundary: pure. What the engine boot does that a Worker must not is left out: no `PostgresDatabaseDriver` and no
 *           `databaseUrl()` (Hyperdrive's binding replaces them, ADR 0542 decision 3), no replicas and no pool
 *           (Hyperdrive pools), no relay `work` loops (the minute Cron Trigger runs `relayOutbox`, decision 4), no
 *           shutdown signal (an isolate ends without one), no dev seeding and no dev owner outside the local
 *           `stackra dev` run (a deployed Worker never runs as `dev`, and `workerDevRun` needs the marker only
 *           `stackra dev` writes, the local platform report and the `dev` environment; deployed environments are
 *           seeded by `stackra db seed` over a direct connection), and no `QueueWorkerService#connect`
 *           (`consumeJobBatch` of `@stackra/queue/worker` resolves its runner per batch). Connect opens no socket: the
 *           invocation's connection opens in `hyperdriveInvocation`; the dev seeding opens its own there, during the
 *           first invocation's boot, and closes it before that invocation's work runs. Written only for a service with
 *           something to connect; nothing to connect means no file and no `boot` option in the entry.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decisions 1, 3 and 4); ADR 0295 (decision 8: boot order belongs to the runtime); ADR
 *                     0263; ADR 0260 (decision 4); ADR 0465 (decision 5); ADR 0315 (decision 1); ADR 0134; STA-2829;
 *                     the loop 1 amendment of 2026-12-04 (V7: seeds at boot in dev); STA-2810; STA-3793.
 */
import type { StackraManifest } from "@stackra/contracts";

import { databaseBootLines } from "#core/functions/database-boot-lines.function";
import { devOwnerBootLines } from "#core/functions/dev-owner-boot-lines.function";
import { generatedHeader } from "#core/functions/generated-header.function";
import { hasEncryptedFields } from "#core/functions/has-encrypted-fields.function";
import { inboxProducersOf } from "#core/functions/inbox-producers-of.function";
import { liveQueryBootLines } from "#core/functions/live-query-boot-lines.function";
import { liveQueryRows } from "#core/functions/live-query-rows.function";
import { traitSubscribers } from "#core/functions/trait-subscribers.function";
import { workerResourceBindingsOf } from "#core/functions/worker-resource-bindings-of.function";
import type { MemberIR } from "#core/types/member-ir.type";

/**
 * The Workers boot file of a service, or `undefined` without a Workers target or with nothing to connect.
 *
 * @param ir - the member read by discovery, with its Workers target.
 * @param built - the manifest built from `ir`, whose live queries (own and hosted) get their refresh wired.
 * @example
 * emitWorkerBoot(ir, manifest); // "...export async function boot(container: Container): Promise<void> {..."
 */
export function emitWorkerBoot(ir: MemberIR, built?: StackraManifest): string | undefined {
  if (ir.workers === undefined || ir.layout !== "service") return undefined;
  const uses = (name: string): boolean =>
    (ir.packages ?? []).includes(name) ||
    ir.dependencies.some((dependency) => dependency.package === name);
  // The Hyperdrive database, only where a Workers environment selects it (`database.driver: hyperdrive`).
  const database = workerResourceBindingsOf(ir).find(({ row }) => row.facts === "database");
  const encrypted = database !== undefined && hasEncryptedFields(ir);
  const traits = database === undefined ? [] : traitSubscribers(ir);
  const outbox = uses("@stackra/outbox");
  const segments = uses("@stackra/segments");
  const workflow = uses("@stackra/workflow");
  const events = outbox || uses("@stackra/events");
  const policies = ((built?.["policies"] ?? []) as readonly unknown[]).length > 0;
  const extensions = ir.classes.some((declared) => declared.kind === "extension");
  const tenancy = uses("@stackra/tenancy");
  // The local `stackra dev` run only (STA-3793), as the engine boot does in dev: the seeded dev user holds owner
  // (STA-2810), at the dev scope with @stackra/scope (STA-3274, STA-2829), in the dev tenant with @stackra/tenancy.
  const devRole = database !== undefined && uses("@stackra/iam") && uses("@stackra/app");
  const devRoot = devRole && uses("@stackra/scope");
  const devHome = devRoot && tenancy;
  // The module seeders are not run here: their list (`#stackra/seeders`) imports the packages' `./testing` entries,
  // which a deployed bundle must never carry; `stackra dev` runs them over the direct URL before wrangler starts.
  if (
    database === undefined &&
    !outbox &&
    !segments &&
    !workflow &&
    !events &&
    !policies &&
    !extensions
  )
    return undefined;
  const live = events && uses("@stackra/realtime") ? liveQueryRows(built) : [];

  const imports = ['import type { Container } from "@stackra/container";'];
  const steps: string[] = [];
  if (policies || devRole)
    imports.push(
      `import { ${[...(policies ? ["connectPolicies"] : []), ...(devRole ? ["seedDevOwner"] : [])].join(", ")} } from "@stackra/iam";`,
    );
  if (devRoot)
    imports.push(
      `import { ${devHome ? "seedScopeRoot" : "seedScopeNode, seedScopeRoot"} } from "@stackra/scope/node";`,
    );
  if (devRole)
    imports.push(
      `import { ${[...(devRoot ? ["devSignInScope"] : []), "devSignInUser"].join(", ")} } from "@stackra/app/server";`,
    );
  if (policies) steps.push("  connectPolicies(container);");
  if (extensions) {
    imports.push('import { connectExtensions } from "@stackra/actions";');
    steps.push("  connectExtensions(container);");
  }
  if (database !== undefined) {
    // A service running @stackra/tenancy refuses a tenant-owned row written with no tenant as tenant_required (412).
    const db = databaseBootLines({
      outbox,
      traits,
      encrypted,
      ...(tenancy ? { tenancy: devHome ? ["seedDevTenant"] : [] } : {}),
    });
    imports.push(
      ...db.imports,
      'import { type WorkerInvocation, workerDevRun } from "@stackra/app/worker";',
      `import { HyperdriveDatabaseDriver${devRole ? ", hyperdriveInvocation" : ""} } from "@stackra/database/worker";`,
      // gen writes a stand-in; the CLI's Workers export overwrites it with compileOrmFunctions' module (STA-3765)
      // extensionless (bundler resolution, ADR 0233): TypeScript finds its `.d.ts`, esbuild its `.js`
      'import compiledFunctions from "./orm-functions.worker";',
    );
    steps.push(
      ...db.steps,
      "  // The local `stackra dev` run, or undefined: the stackra dev marker, a local developer machine and the dev",
      "  // environment must all hold, so a deployed Worker never gets an answer (STA-3793).",
      "  const devRun = workerDevRun(invocation.env);",
      "  // Builds the isolate's ORM configuration once; each invocation's connection opens in hyperdriveInvocation.",
      "  await HyperdriveDatabaseDriver.connect({",
      `    binding: config?.hyperdrive.binding ?? ${JSON.stringify(database.binding)},`,
      "    ...(config === undefined ? {} : { timeouts: config.timeouts }),",
      "    // PGlite, the default dev database, serves one session: one connection per invocation, a nested requiresNew",
      "    // transaction a savepoint on it, or the second connection waits on the first forever (STA-3793).",
      "    ...(devRun?.singleSession === true ? { singleSession: true } : {}),",
      "    // MikroORM's entity functions made ahead of time in Node: a Worker may not generate code (`new Function`).",
      "    ...(compiledFunctions === undefined ? {} : { compiledFunctions }),",
      db.subscribers,
      "  });",
    );
    if (outbox) steps.push("  connectNativeWriteWatcher(container.get(OutboxWriterService));");
  }
  const relayInbox = outbox && inboxProducersOf(ir).length > 0;
  if (outbox)
    imports.push(
      `import { ${["InboxService", ...(database === undefined ? [] : ["OutboxWriterService"]), ...(relayInbox ? ["RelayInboxService"] : [])].join(", ")} } from "@stackra/outbox/node";`,
    );
  // The services that connect themselves to the booted container, in the engine boot's order.
  const selfConnecting = [
    [segments, "SegmentService", "@stackra/segments/node"],
    [workflow, "AutomationService", "@stackra/workflow/node"],
  ] as const;
  for (const [wanted, service, from] of selfConnecting)
    if (wanted) {
      imports.push(`import { ${service} } from "${from}";`);
      steps.push(`  container.get(${service}).connect(container);`);
    }
  const bus = liveQueryBootLines(
    events,
    live,
    "  // The relay fans the refresh out across isolates when it is bound (the Durable Object realtime driver).",
  );
  imports.push(...bus.imports);
  steps.push(...bus.steps);
  if (outbox) steps.push("  container.get(InboxService).connect(container);");
  if (relayInbox) steps.push("  container.get(RelayInboxService).connect(container);");
  // Last, once the bus and the inbox are connected, as the engine boot seeds (V7, STA-2810): the local dev run only.
  if (devRole)
    steps.push(
      "  // stackra dev on local workerd only (STA-3793): the dev owner the engine boot seeds in dev, in one invocation's",
      "  // connections (a Worker opens none outside one). workerDevRun answers nothing in a deployed Worker, so a",
      "  // deployment never seeds. Idempotent: a reloaded isolate finds the root, the dev scope and the snapshot there.",
      "  if (devRun !== undefined)",
      "    await hyperdriveInvocation(async () => {",
      ...devOwnerBootLines({ devRoot, devHome, indent: "      " }),
      "    });",
    );

  const header = generatedHeader({
    from: "package.json, the models under src/ and the Runway values of the Workers environments",
    purpose: `the Workers boot of ${ir.package}: connects what needs the booted container, once per isolate, in order.`,
    boundary:
      "the database is Hyperdrive's binding (no url, no pool, no replicas); no relay loop and no shutdown signal run " +
      "in a Worker, the dev seeding runs only in the local stackra dev run (workerDevRun), and `boot` opens no " +
      "connection outside an invocation's own.",
    runtime: "worker",
  });
  return [
    header,
    // oxlint-disable-next-line unicorn/no-array-sort -- sorts an array built here, which nothing else holds; toSorted is ES2023 and the base lib is ES2022
    ...imports.sort(),
    ...bus.declarations,
    "",
    "/** Connects the legal holds and the database, then the services that resolve classes from the container, once per isolate. */",
    database === undefined
      ? "export async function boot(container: Container): Promise<void> {"
      : "export async function boot(container: Container, invocation: WorkerInvocation): Promise<void> {",
    ...steps,
    "}",
    "",
  ].join("\n");
}
