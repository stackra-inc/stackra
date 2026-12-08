/**
 * Stackra file contract:
 * Purpose: `emitWorkerBoot`, a Workers service's `#stackra/boot.worker` (`.stackra/gen/boot.worker.ts`): one
 *          `boot(container)` that `createWorkerService` runs once per isolate, connecting what needs the booted
 *          container in the engine boot's order (`emitBoot`): the record policies, the extension slots, the bound
 *          `HoldRegistry` and `SequenceTimeZone`, the visibility resolver, `HyperdriveDatabaseDriver.connect` with the
 *          bound `DatabaseConfig`'s Hyperdrive binding and session timeouts, MikroORM's pre-compiled entity functions
 *          (`./orm-functions.worker`, `WORKER_FILES.ormFunctions`: Workers forbid the `new Function` MikroORM
 *          builds them with, STA-3765) when that module has them, and the same subscribers (the legal-hold
 *          one, the `StampSubscriber`, the `AppendOnlySubscriber`, the trait subscribers, `TenantRequiredSubscriber`
 *          with `@stackra/tenancy` (STA-2829), the `EncryptedFieldsSubscriber` and the outbox writer) followed by the
 *          native-write watcher, `segments.connect`, `AutomationService#connect`, `EventBus#connect`, the live queries'
 *          refresh, `InboxService#connect` and `RelayInboxService#connect`.
 * Boundary: pure. What the engine boot does that a Worker must not is left out: no `PostgresDatabaseDriver` and no
 *           `databaseUrl()` (Hyperdrive's binding replaces them, ADR 0542 decision 3), no replicas and no pool
 *           (Hyperdrive pools), no relay `work` loops (the minute Cron Trigger runs `relayOutbox`, decision 4), no
 *           shutdown signal (an isolate ends without one), no dev seeding and no dev owner (a Worker never runs as
 *           `dev`; seeds run from `stackra db seed` over a direct connection), and no `QueueWorkerService#connect`
 *           (`consumeJobBatch` of `@stackra/queue/worker` resolves its runner per batch). Connect opens no socket: the
 *           invocation's connection opens in `hyperdriveInvocation`. Written only for a service with something to
 *           connect; nothing to connect means no file and no `boot` option in the entry.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decisions 1, 3 and 4); ADR 0295 (decision 8: boot order belongs to the runtime); ADR
 *                     0263; ADR 0260 (decision 4); ADR 0465 (decision 5); ADR 0315 (decision 1); ADR 0134; STA-2829.
 */
import type { StackraManifest } from "@stackra/contracts";

import { databaseBootLines } from "#core/functions/database-boot-lines.function";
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
  if (policies) {
    imports.push('import { connectPolicies } from "@stackra/iam";');
    steps.push("  connectPolicies(container);");
  }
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
      ...(uses("@stackra/tenancy") ? { tenancy: [] } : {}),
    });
    imports.push(
      ...db.imports,
      'import { HyperdriveDatabaseDriver } from "@stackra/database/worker";',
      // gen writes a stand-in; the CLI's Workers export overwrites it with compileOrmFunctions' module (STA-3765)
      // extensionless (bundler resolution, ADR 0233): TypeScript finds its `.d.ts`, esbuild its `.js`
      'import compiledFunctions from "./orm-functions.worker";',
    );
    steps.push(
      ...db.steps,
      "  // Builds the isolate's ORM configuration once; each invocation's connection opens in hyperdriveInvocation.",
      "  await HyperdriveDatabaseDriver.connect({",
      `    binding: config?.hyperdrive.binding ?? ${JSON.stringify(database.binding)},`,
      "    ...(config === undefined ? {} : { timeouts: config.timeouts }),",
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

  const header = generatedHeader({
    from: "package.json, the models under src/ and the Runway values of the Workers environments",
    purpose: `the Workers boot of ${ir.package}: connects what needs the booted container, once per isolate, in order.`,
    boundary:
      "the database is Hyperdrive's binding (no url, no pool, no replicas); no relay loop, no shutdown signal and no " +
      "dev seeding run in a Worker, and `boot` opens no connection: each invocation opens its own.",
    runtime: "worker",
  });
  return [
    header,
    // oxlint-disable-next-line unicorn/no-array-sort -- sorts an array built here, which nothing else holds; toSorted is ES2023 and the base lib is ES2022
    ...imports.sort(),
    ...bus.declarations,
    "",
    "/** Connects the legal holds and the database, then the services that resolve classes from the container, once per isolate. */",
    "export async function boot(container: Container): Promise<void> {",
    ...steps,
    "}",
    "",
  ].join("\n");
}
