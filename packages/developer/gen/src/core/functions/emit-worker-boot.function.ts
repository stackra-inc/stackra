/**
 * Stackra file contract:
 * Purpose: `emitWorkerBoot`, a Workers service's `#stackra/boot.worker` (`.stackra/gen/boot.worker.ts`): one
 *          `boot(container)` that `createWorkerService` runs once per isolate, connecting what needs the booted
 *          container in the engine boot's order (`emitBoot`): the record policies, the extension slots, the bound
 *          `HoldRegistry` and `SequenceTimeZone`, the visibility resolver, `HyperdriveDatabaseDriver.connect` with the
 *          bound `DatabaseConfig`'s Hyperdrive binding and session timeouts and the same subscribers (the legal-hold
 *          one, the `StampSubscriber`, the `AppendOnlySubscriber`, the trait subscribers, the `EncryptedFieldsSubscriber`
 *          and the outbox writer) followed by the native-write watcher, `segments.connect`, `AutomationService#connect`,
 *          `EventBus#connect`, the live queries' refresh, `InboxService#connect` and `RelayInboxService#connect`.
 * Boundary: pure. What the engine boot does that a Worker must not is left out: no `PostgresDatabaseDriver` and no
 *           `databaseUrl()` (Hyperdrive's binding replaces them, ADR 0542 decision 3), no replicas and no pool (Hyperdrive
 *           pools), no relay `work` loops (the minute Cron Trigger runs `relayOutbox`, decision 4), no shutdown signal
 *           (an isolate ends without one), no dev seeding and no dev owner (a Worker never runs as `dev`; seeds run from
 *           `stackra db seed` over a direct connection), and no `QueueWorkerService#connect` (`consumeJobBatch` of
 *           `@stackra/queue/worker` resolves its runner per batch). Connect opens no socket: the invocation's
 *           connection opens in `hyperdriveInvocation`. Written only for a service with something to connect; nothing
 *           to connect means no file and no `boot` option in the entry.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decisions 1, 3 and 4); ADR 0295 (decision 8: boot order belongs to the runtime); ADR
 *                     0263; ADR 0260 (decision 4); ADR 0465 (decision 5); ADR 0315 (decision 1); ADR 0134.
 */
import type { StackraManifest } from "@stackra/contracts";

import { LIVE_QUERY_LISTENER } from "#core/constants/live-query-listener.constant";
import { generatedHeader } from "#core/functions/generated-header.function";
import { hasEncryptedFields } from "#core/functions/has-encrypted-fields.function";
import { inboxProducersOf } from "#core/functions/inbox-producers-of.function";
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
    imports.push(
      'import { HoldRegistry, SequenceTimeZone } from "@stackra/database/contracts";',
      `import { ${["AppendOnlySubscriber", "connectHoldRegistry", ...(outbox ? ["connectNativeWriteWatcher"] : []), "connectSequenceTimeZone", "connectVisibilityFilter", "DatabaseConfig", "HoldSubscriber", "StampSubscriber", ...traits].join(", ")} } from "@stackra/database";`,
      'import { HyperdriveDatabaseDriver } from "@stackra/database/worker";',
    );
    if (encrypted)
      imports.push(
        'import { FieldCipher, KeyProvider } from "@stackra/contracts";',
        'import { EncryptedFieldsSubscriber } from "@stackra/model";',
      );
    steps.push(
      "  connectHoldRegistry(container.has(HoldRegistry) ? container.get(HoldRegistry) : undefined);",
      "  connectSequenceTimeZone(",
      "    container.has(SequenceTimeZone) ? container.get(SequenceTimeZone) : undefined,",
      "  );",
      "  connectVisibilityFilter(container);",
      "  const config = container.has(DatabaseConfig) ? container.get(DatabaseConfig) : undefined;",
      "  // Builds the isolate's ORM configuration once; each invocation's connection opens in hyperdriveInvocation.",
      "  await HyperdriveDatabaseDriver.connect({",
      `    binding: config?.hyperdrive.binding ?? ${JSON.stringify(database.binding)},`,
      "    ...(config === undefined ? {} : { timeouts: config.timeouts }),",
      `    subscribers: [new HoldSubscriber(), new StampSubscriber(), new AppendOnlySubscriber()${traits.map((name) => `, new ${name}()`).join("")}${encrypted ? ", new EncryptedFieldsSubscriber(container.get(FieldCipher), undefined, container.has(KeyProvider) ? container.get(KeyProvider) : undefined)" : ""}${outbox ? ", container.get(OutboxWriterService)" : ""}],`,
      "  });",
    );
    if (outbox) steps.push("  connectNativeWriteWatcher(container.get(OutboxWriterService));");
  }
  const relayInbox = outbox && inboxProducersOf(ir).length > 0;
  if (outbox)
    imports.push(
      `import { ${["InboxService", ...(database === undefined ? [] : ["OutboxWriterService"]), ...(relayInbox ? ["RelayInboxService"] : [])].join(", ")} } from "@stackra/outbox/node";`,
    );
  if (segments) {
    imports.push('import { SegmentService } from "@stackra/segments/node";');
    steps.push("  container.get(SegmentService).connect(container);");
  }
  if (workflow) {
    imports.push('import { AutomationService } from "@stackra/workflow/node";');
    steps.push("  container.get(AutomationService).connect(container);");
  }
  if (events) {
    imports.push(
      live.length > 0
        ? 'import { BroadcastAudience, type Event, EVENT_NAMES, EventBus, Listener, type ListenerContext } from "@stackra/events";'
        : 'import { EventBus } from "@stackra/events";',
    );
    steps.push("  const bus = container.get(EventBus);", "  bus.connect(container);");
  }
  if (live.length > 0) {
    imports.push(
      'import type { RecordedEvent } from "@stackra/events/contracts";',
      'import { type BroadcastRoute, liveQueryRoutes, RealtimeBroadcaster, RealtimeRelay } from "@stackra/realtime";',
    );
    steps.push(
      "  // The relay fans the refresh out across isolates when it is bound (the Durable Object realtime driver).",
      "  const realtime = container.has(RealtimeRelay) ? container.get(RealtimeRelay) : container.get(RealtimeBroadcaster);",
      "  const send = (record: RecordedEvent, route: BroadcastRoute): Promise<unknown> => realtime.broadcast(record, route);",
      "  for (const refresh of LIVE_QUERIES)",
      "    for (const route of liveQueryRoutes({",
      "      ...refresh,",
      "      invalidateOn: refresh.invalidateOn.map((eventName) => ({ eventName, prototype: {} })),",
      "    })) {",
      "      const type = EVENT_NAMES.byName.get(route.name);",
      "      if (type === undefined)",
      "        throw new Error(`the live query event ${route.name} is not registered: run stackra gen`);",
      "      bus.subscribe(type, new LiveQueryRefreshListener(send, route));",
      "    }",
    );
  }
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
    ...(live.length > 0
      ? [
          "",
          "/** The live queries: each one's permission, refresh audience and invalidating events (wire names). */",
          "const LIVE_QUERIES: readonly {",
          "  readonly permission: string;",
          "  readonly audience: BroadcastAudience;",
          "  readonly invalidateOn: readonly string[];",
          "}[] = [",
          ...live,
          "];",
          ...LIVE_QUERY_LISTENER,
        ]
      : []),
    "",
    "/** Connects the legal holds and the database, then the services that resolve classes from the container, once per isolate. */",
    "export async function boot(container: Container): Promise<void> {",
    ...steps,
    "}",
    "",
  ].join("\n");
}
