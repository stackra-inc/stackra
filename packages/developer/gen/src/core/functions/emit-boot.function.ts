/**
 * Stackra file contract:
 * Purpose: `emitBoot`, a service's `#stackra/boot` (`.stackra/gen/boot.ts`): one `boot(container, { signal })`
 *          that connects what needs the booted container, in order: the record policies (`connectPolicies`, when the
 *          manifest lists one, so `ctx.authorize(record)` builds each with its dependencies; STA-2045), the extension
 *          slots (`connectExtensions`, when the service declares an extension, so a slot builds each one), the bound
 *          `HoldRegistry` and `SequenceTimeZone` drivers (or none), the container itself as the reads' visibility
 *          resolver (`connectVisibilityFilter`, so reads AND the bound `VisibilityFilter`'s conditions, writes stamp
 *          the call's actor and the call's time zone is read; ADR 0333 decision 4, STA-2044),
 *          `PostgresDatabaseDriver.connect` with `databaseUrl()`, the url the service's Encore
 *          `database` provides (`emitEncoreDatabase`; boot never imports `stackra-encore`, STA-1652), the read replicas of `DATABASE_REPLICA_URLS` (comma-separated, none when unset) with the lag guard's reading reuse (`DatabaseConfig.replicaReads.probeEvery`, STA-1464),
 *          the bound `DatabaseConfig`'s session `timeouts` and `pool` (its `max` replaced by `DATABASE_POOL_MAX`, the
 *          instance's share of the runway `poolBudget`, ADR 0473) and the subscribers: the legal-hold one, the
 *          `StampSubscriber`, the `AppendOnlySubscriber` (stackra-256), the trait subscribers of `traitSubscribers`, `@stackra/tenancy/node`'s `TenantRequiredSubscriber` (a tenant-owned row written with no tenant is `tenant_required`, 412, never a 500; STA-2829) when the service runs `@stackra/tenancy`, the `EncryptedFieldsSubscriber` over the bound `FieldCipher` and, when bound, the `KeyProvider` its blind indexes need (when a model, own or a declared package's, has
 *          `HasEncryptedFields`; stackra-262) and the outbox writer among its subscribers, then the outbox writer as the
 *          native-write watcher (`connectNativeWriteWatcher`, so a native `CrudService` write reaches the change log;
 *          STA-2047),
 *          `segments.connect(container)`, `AutomationService#connect` (so a published automation's principal is checked
 *          against its scope, ADR 0495, when the service runs `@stackra/workflow`), `QueueWorkerService#connect` (so a
 *          job a generated Encore subscription delivers, or `queue:work` reserves, runs through the pipeline, when the
 *          service runs `@stackra/queue`; STA-2046), `EventBus#connect` and
 *          `InboxService#connect` (the
 *          registered listeners and relays, disconnected when the signal aborts), the live queries' refresh (one
 *          `liveQueryRoutes` call per query with `cache.invalidateOn`, each route subscribed on the bus and sent through
 *          `RealtimeRelay` or `RealtimeBroadcaster`, when the service runs `@stackra/realtime`; STA-1445), then, in dev,
 *          every module's seeders (`runDevSeeders` over `#stackra/seeders`, imported only then, when `seedsAtBoot`: a
 *          database, `@stackra/app` and a seeder; V7) and the seeded dev user's owner-at-root snapshot (`seedDevOwner`
 *          for `devSignInUser`, when the service runs `@stackra/iam` and `@stackra/app`; STA-2810; with
 *          `@stackra/scope` too, at the root node `seedScopeRoot` of `@stackra/scope/node` adds when missing;
 *          STA-3274; and at the dev scope `devSignInScope` names, the scope `stackra dev token` acts in by default, in
 *          that scope's own partition: with `@stackra/tenancy` the dev tenant `seedDevTenant` of
 *          `@stackra/tenancy/node` adds under that root, with `@stackra/scope` alone the node `seedScopeNode` adds
 *          there, and a warning names `stackra dev token --platform` when the boot could not add it; STA-2829), so
 *          seeding runs with the bus, inbox and workers connected, as `stackra db seed` does; then
 *          `relay.connect(container, { service: "<member>", publishes: [...] })` (the deployment identity every
 *          envelope names as its producer, and, from the built manifest, the wire names the service publishes, so the
 *          relay dead-letters any other event; STA-1792) and
 *          the relay's `work` loop until the signal aborts, beside it the cross-app relay's (`CrossAppRelayService`, for
 *          a producer with a runway `events` block) and, before them, `RelayInboxService#connect` for a service with the
 *          cross-app inbox (STA-1910). A signal already aborted when `boot` starts connects
 *          nothing; one that aborts while the database connects disconnects the bus and inbox at once.
 * Boundary: pure. Each step is written only when the service runs its package (`@stackra/database` or a model,
 *           `@stackra/outbox`, `@stackra/segments`, `@stackra/events`, `@stackra/workflow`, `@stackra/queue`); nothing to connect means no file. The connection
 *           strings are the runtime's (Encore's database, and `DATABASE_REPLICA_URLS` when the runtime provides
 *           one; runway does not set it for `readReplica` yet: Runway plan PR 10/11, STA-2001), never logged; `@stackra/app/server` calls `boot` once it hands the entry its container.
 *           The dev seeding runs only when the one environment reader (`runningEnvironment`) answers `dev`, and
 *           `runDevSeeders` refuses any other answer, so `test`, `preview`, `staging` and `production` never seed at
 *           boot. The reader answers `dev` under `stackra dev` and also on a host with neither a platform report nor
 *           `STACKRA_ENVIRONMENT` (a plain engine run, or the server entry under bare node), so a self-hosted runtime
 *           must set `STACKRA_ENVIRONMENT`, as it already must for the dev sign-in; the seed entry passes `seed: false`, since `stackra db seed` runs the seeders it was asked for. A
 *           failing seeder rejects `boot`, which fails the process with the seeder's name.
 * Runtime: isomorphic
 * Governing contract: ADR 0014 (decision 5: the runtime provides the connection); ADR 0078 (the outbox relay); ADR
 *                     0332 (segments); ADR 0295 (decision 8: boot order belongs to the runtime); ADR 0134 (2026-10-24
 *                     amendment: every disposal path asks the connected `HoldRegistry`); ADR 0394 (decision 1); ADR 0263 (the
 *                     container is ready before anything resolves from it); ADR 0260 (decision 4: typed subscribers
 *                     and relays receive only once connected); ADR 0465 (decision 5: the model encryption path); ADR 0238 (the
 *                     service's own database, stackra-250); ADR 0473 (decision 2: the pool); ADR 0057 (decision 6: read replicas); ADR 0315 (decision 1: a
 *                     query with `cache.invalidateOn` is live, its refresh sent after commit); the loop 1 amendment of 2026-12-04 (A7 and
 *                     V7: module seeds run in-process at boot in `dev`).
 */
import type { StackraManifest } from "@stackra/contracts";

import { databaseBootLines } from "#core/functions/database-boot-lines.function";
import { generatedHeader } from "#core/functions/generated-header.function";
import { hasEncryptedFields } from "#core/functions/has-encrypted-fields.function";
import { inboxProducersOf } from "#core/functions/inbox-producers-of.function";
import { integrationWireNames } from "#core/functions/integration-wire-names.function";
import { liveQueryBootLines } from "#core/functions/live-query-boot-lines.function";
import { liveQueryRows } from "#core/functions/live-query-rows.function";
import { seedsAtBoot } from "#core/functions/seeds-at-boot.function";
import { traitSubscribers } from "#core/functions/trait-subscribers.function";
import { usesDatabase } from "#core/functions/uses-database.function";
import type { MemberIR } from "#core/types/member-ir.type";

/**
 * The boot file of a service, or undefined when it has nothing to connect.
 *
 * @param ir - the member read by discovery.
 * @param built - the manifest built from `ir`, whose live queries (own and hosted) get their refresh wired and whose
 *                integration events (own and hosted) are the only wire names its relay publishes.
 * @example
 * emitBoot(serviceIr); // "...export async function boot(container: Container, options: ...): Promise<void> {..."
 */
export function emitBoot(ir: MemberIR, built?: StackraManifest): string | undefined {
  if (ir.layout !== "service") return undefined;
  const uses = (name: string): boolean =>
    (ir.packages ?? []).includes(name) ||
    ir.dependencies.some((dependency) => dependency.package === name);
  const database = usesDatabase(ir);
  // A model with `HasEncryptedFields` (own or a declared package's) is sealed by the subscriber, never written in clear.
  const encrypted = hasEncryptedFields(ir);
  // Trait subscribers (`TreeSubscriber`, ...) run before the encrypted fields are sealed.
  const traits = traitSubscribers(ir);
  const outbox = uses("@stackra/outbox");
  const segments = uses("@stackra/segments");
  const workflow = uses("@stackra/workflow");
  // The worker runs each delivered or reserved job through the container's pipeline (ADR 0148 decision 6, STA-2046).
  const queue = uses("@stackra/queue");
  // The outbox depends on the bus, so a service with an outbox has one to connect.
  const events = outbox || uses("@stackra/events");
  // A record policy is built from the booted container when `ctx.authorize(record)` runs it (ADR 0132, STA-2045).
  const policies = ((built?.["policies"] ?? []) as readonly unknown[]).length > 0;
  // A slot builds each registered extension from the booted container, so the slots need it connected (ADR 0305).
  const extensions = ir.classes.some((declared) => declared.kind === "extension");
  // Under `stackra dev` the workspace's seeded dev user holds owner at the root, in the service's own snapshot store, so
  // its dev token reaches the actions the bound AccessControl decides; nowhere else is there a dev user (STA-2810).
  const devRole = database && uses("@stackra/iam") && uses("@stackra/app");
  // With @stackra/scope the dev boot adds the tree's root node first (seedScopeRoot) and grants the owner role there:
  // a served call answers only a node the tree holds (STA-3274), and a fresh dev database holds none.
  const devRoot = devRole && uses("@stackra/scope");
  // A service running @stackra/tenancy refuses a tenant-owned row written with no tenant as tenant_required (412).
  const tenancy = uses("@stackra/tenancy");
  // With @stackra/tenancy the dev boot adds the dev tenant under that root too, and grants the owner role there in the
  // tenant's own partition: `stackra dev token` acts in it by default, so the token's writes have a tenant (STA-2829).
  const devHome = devRoot && tenancy;
  // In dev every module's seeders run once boot has connected the database and the bus (V7); the list is #stackra/seeders.
  const seeds = database && seedsAtBoot(ir);
  if (
    !database &&
    !outbox &&
    !segments &&
    !workflow &&
    !queue &&
    !events &&
    !policies &&
    !extensions
  )
    return undefined;
  // Live queries refresh their clients through realtime after each invalidating event commits (ADR 0315 decision 1).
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
  if (devRole || seeds)
    imports.push(
      `import { ${[...(devRoot ? ["devSignInScope"] : []), ...(devRole ? ["devSignInUser"] : []), ...(seeds ? ["runningEnvironment"] : [])].join(", ")} } from "@stackra/app/server";`,
    );
  if (policies) steps.push("  connectPolicies(container);");
  if (extensions) {
    imports.push('import { connectExtensions } from "@stackra/actions";');
    steps.push("  connectExtensions(container);");
  }
  if (database) {
    const db = databaseBootLines({
      outbox,
      traits,
      encrypted,
      ...(tenancy ? { tenancy: devHome ? ["seedDevTenant"] : [] } : {}),
    });
    imports.push(
      ...db.imports,
      `import { databaseUrl, PostgresDatabaseDriver${seeds ? ", runDevSeeders" : ""} } from "@stackra/database/node";`,
    );
    steps.push(
      ...db.steps,
      '  const replicas = (process.env["DATABASE_REPLICA_URLS"] ?? "").split(",").filter((url) => url !== "");',
      "  // The instance's share of the runway poolBudget (ADR 0473), set by the deploy; DatabaseConfig.pool.max otherwise.",
      '  const poolMax = Number(process.env["DATABASE_POOL_MAX"] ?? "");',
      "  await PostgresDatabaseDriver.connect({",
      "    // The seed entry passes the direct url (STA-1709); a server reads the one Encore provided (STA-1652).",
      "    url: options.url ?? databaseUrl(),",
      "    replicas,",
      "    ...(config === undefined ? {} : { timeouts: config.timeouts, replicaProbe: config.replicaReads.probeEvery }),",
      "    pool: { ...config?.pool, ...(Number.isInteger(poolMax) && poolMax > 0 ? { max: poolMax } : {}) },",
      db.subscribers,
      "  });",
    );
    // A native CrudService write (increment, soft delete, restore, repath, purge) fires no ORM event, so the writer
    // hears of it through the watcher, or search, segments and change consumers keep stale rows (STA-2047).
    if (outbox) steps.push("  connectNativeWriteWatcher(container.get(OutboxWriterService));");
  }
  // The cross-app relay (STA-1910): a producer with a runway `events` block delivers; a consumer of a contract-only
  // producer's events has the inbox route, whose refusals log through the container.
  const crossApp = outbox && ir.eventsRelay !== undefined;
  const relayInbox = outbox && inboxProducersOf(ir).length > 0;
  if (outbox)
    imports.push(
      `import { ${[...(crossApp ? ["CrossAppRelayService"] : []), "InboxService", "OutboxRelayService", "OutboxWriterService", ...(relayInbox ? ["RelayInboxService"] : [])].join(", ")} } from "@stackra/outbox/node";`,
    );
  if (segments) {
    imports.push('import { SegmentService } from "@stackra/segments/node";');
    steps.push("  container.get(SegmentService).connect(container);");
  }
  if (workflow) {
    imports.push('import { AutomationService } from "@stackra/workflow/node";');
    steps.push("  container.get(AutomationService).connect(container);");
  }
  if (queue) {
    imports.push('import { QueueWorkerService } from "@stackra/queue/node";');
    steps.push("  container.get(QueueWorkerService).connect(container);");
  }
  const bus = liveQueryBootLines(
    events,
    live,
    "  // With more than one instance the relay fans the refresh out; with the local fanout both deliver the same.",
  );
  imports.push(...bus.imports);
  steps.push(...bus.steps);
  if (outbox)
    steps.push("  const inbox = container.get(InboxService);", "  inbox.connect(container);");
  if (relayInbox) steps.push("  container.get(RelayInboxService).connect(container);");
  if (events)
    steps.push(
      "  const disconnect = (): void => {",
      "    bus.disconnect();",
      ...(outbox ? ["    inbox.disconnect();"] : []),
      "  };",
      // An abort listener added after the abort never fires.
      "  if (options.signal.aborted) disconnect();",
      '  else options.signal.addEventListener("abort", disconnect, { once: true });',
    );
  // The dev seeding and the dev owner run once the bus, the inbox, the queue worker, segments and the automation service are
  // connected, and before the relay starts: the state `stackra db seed` runs its seeders in, so an event a seeder's
  // commit dispatches reaches the generated listeners (review M1). A signal aborted by now has disconnected them.
  // Seeds first, so the dev owner's snapshot finds the scope root a seeder made (V7, then STA-2810).
  if (seeds)
    steps.push(
      "  // Dev only (V7): every module's seeders, in dependency order, once the engine has applied the migrations and the",
      "  // database, bus, inbox and workers are connected, before the relay starts (the state `stackra db seed` seeds in).",
      "  // The guard is the one environment reader answering dev (stackra dev, or a host with neither a platform report",
      "  // nor STACKRA_ENVIRONMENT), and runDevSeeders refuses any other answer, so test, preview, staging and production",
      "  // never seed here; the list is imported only in dev. A failing seeder rejects boot with its name. The seed entry",
      "  // passes seed: false.",
      "  if (options.seed !== false) {",
      "    const environment = runningEnvironment();",
      '    if (environment === "dev") {',
      '      const { seeders } = await import("#stackra/seeders");',
      `      await runDevSeeders({ container, member: ${JSON.stringify(ir.member)}, seeders, environment });`,
      "    }",
      "  }",
    );
  if (devRole)
    steps.push(
      "  // stackra dev only: the seeded dev user holds owner at the root (STA-2810); devSignInUser answers no one in",
      "  // any other environment, and a deployment carrying the dev issuer's keys never boots.",
      "  const devUser = devSignInUser(container);",
      ...(devRoot
        ? [
            devHome
              ? "  // With tenancy the dev token acts in the dev tenant by default (STA-2829): the tenant node under the root, its"
              : "  // The dev token acts in the dev scope by default (STA-2829): its node under the root, at the first level the",
            devHome
              ? "  // id the workspace's dev scope, and the dev user's owner snapshot in that tenant's partition."
              : "  // tree allows there, and the dev user's owner snapshot in that scope's partition.",
            "  if (devUser !== undefined) {",
            "    const devRoot = await seedScopeRoot(container);",
            "    const devId = devSignInScope(container);",
            devHome
              ? "    const devScope = await seedDevTenant(container, devRoot, devId);"
              : '    const devScope = await seedScopeNode(container, devRoot, { id: devId, label: "dev", name: "Dev scope" });',
            "    // a dev set naming a scope the boot could not add: every call of the default dev token would be refused",
            "    if (devId !== undefined && devScope === undefined)",
            '      console.warn("stackra dev: the dev scope was not added to the scope tree, so the default dev token is refused; restart stackra dev after stackra gen, or use stackra dev token --platform");',
            "    await seedDevOwner(container, devUser, devRoot, devScope);",
            "  }",
          ]
        : ["  if (devUser !== undefined) await seedDevOwner(container, devUser);"]),
    );
  if (outbox)
    steps.push(
      "  if (options.relay !== false) {",
      "    const relay = container.get(OutboxRelayService);",
      // The deployment identity every envelope names as its producer, and the wire names it may publish (STA-1792).
      `    relay.connect(container, { service: ${JSON.stringify(ir.member)}${built === undefined ? "" : `, publishes: ${JSON.stringify(integrationWireNames(built))}`} });`,
      "    void relay.work({ signal: options.signal });",
      ...(crossApp
        ? [
            "    const crossApp = container.get(CrossAppRelayService);",
            "    crossApp.connect(container);",
            "    void crossApp.work({ signal: options.signal });",
          ]
        : []),
      "  }",
    );

  const header = generatedHeader({
    from: "package.json and the models under src/",
    purpose: `the boot of ${ir.package}: connects what needs the booted container, in order.`,
    boundary:
      "the database url is Encore's, the replicas and the shutdown signal the runtime's; the relay's loop runs until the signal " +
      "aborts, and `boot` resolves once everything is connected.",
    runtime: "node",
  });
  return [
    header,
    // oxlint-disable-next-line unicorn/no-array-sort -- sorts an array built here, which nothing else holds; toSorted is ES2023 and the base lib is ES2022
    ...imports.sort(),
    ...bus.declarations,
    "",
    "/** Connects the legal holds and the database, then the services that resolve classes from the container (the bus and inbox until shutdown), then the relay. */",
    "export async function boot(",
    "  container: Container,",
    // `seed` exists only where boot seeds, so the seed entry's `seed: false` type-checks exactly there (V7).
    `  options: { readonly signal: AbortSignal; readonly url?: string; readonly relay?: boolean${seeds ? "; readonly seed?: boolean" : ""} },`,
    "): Promise<void> {",
    "  if (options.signal.aborted) return;",
    ...steps,
    "}",
    "",
  ].join("\n");
}
