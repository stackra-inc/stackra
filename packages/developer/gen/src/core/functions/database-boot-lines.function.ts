/**
 * Stackra file contract:
 * Purpose: `databaseBootLines(options)`, the database part a generated boot shares across targets, used by the engine
 *          boot (`emitBoot`, Postgres) and the Workers boot (`emitWorkerBoot`, Hyperdrive): the contracts and
 *          `@stackra/database` imports (the native-write watcher with the outbox, each trait subscriber, the field
 *          cipher with encrypted fields, and `@stackra/tenancy/node`'s `TenantRequiredSubscriber` for a service that
 *          runs tenancy, with any other name the boot takes from that entry), the steps before connect (legal holds,
 *          the sequence time zone, the visibility filter, the bound `DatabaseConfig`), and the `subscribers` list each
 *          driver's `connect` takes.
 * Boundary: pure; prints exactly the lines both emitters printed before, plus, with `tenancy`, the subscriber that
 *           answers a tenant-owned row written with no tenant as `tenant_required` (412) instead of the ORM's
 *           required-field error, a 500 (STA-2829). Each emitter adds its own driver import and `connect` call around
 *           these lines.
 * Runtime: isomorphic
 * Governing contract: ADR 0263; ADR 0260 (decision 4); ADR 0465 (decision 5); ADR 0542 (decisions 1 and 3); STA-2829.
 */

/**
 * The shared imports, the steps before `connect`, and the `subscribers: [...]` line of `connect`.
 *
 * @example
 * const db = databaseBootLines({ outbox: true, traits: [], encrypted: false });
 * databaseBootLines({ outbox: false, traits: [], encrypted: false, tenancy: ["seedDevTenant"] }); // + the subscriber
 */
export function databaseBootLines(options: {
  readonly outbox: boolean;
  readonly traits: readonly string[];
  readonly encrypted: boolean;
  /**
   * The service runs `@stackra/tenancy`: the names its boot imports from `@stackra/tenancy/node` beside
   * `TenantRequiredSubscriber`, which this adds; absent when it does not.
   */
  readonly tenancy?: readonly string[];
}): { readonly imports: string[]; readonly steps: string[]; readonly subscribers: string } {
  const { outbox, traits, encrypted, tenancy } = options;
  const imports = [
    'import { HoldRegistry, SequenceTimeZone } from "@stackra/database/contracts";',
    // The trait subscribers' names (Tree, ValidateOnFlush) sort after StampSubscriber, so appending keeps the order.
    `import { ${["AppendOnlySubscriber", "connectHoldRegistry", ...(outbox ? ["connectNativeWriteWatcher"] : []), "connectSequenceTimeZone", "connectVisibilityFilter", "DatabaseConfig", "HoldSubscriber", "StampSubscriber", ...traits].join(", ")} } from "@stackra/database";`,
    ...(encrypted
      ? [
          'import { FieldCipher, KeyProvider } from "@stackra/contracts";',
          'import { EncryptedFieldsSubscriber } from "@stackra/model";',
        ]
      : []),
    ...(tenancy === undefined
      ? []
      : [
          // oxlint-disable-next-line unicorn/no-array-sort -- sorts a copy built here; toSorted is ES2023 and the base lib is ES2022
          `import { ${[...tenancy, "TenantRequiredSubscriber"].sort((a, b) => a.localeCompare(b)).join(", ")} } from "@stackra/tenancy/node";`,
        ]),
  ];
  const steps = [
    "  connectHoldRegistry(container.has(HoldRegistry) ? container.get(HoldRegistry) : undefined);",
    "  connectSequenceTimeZone(",
    "    container.has(SequenceTimeZone) ? container.get(SequenceTimeZone) : undefined,",
    "  );",
    "  connectVisibilityFilter(container);",
    "  const config = container.has(DatabaseConfig) ? container.get(DatabaseConfig) : undefined;",
  ];
  const subscribers = `    subscribers: [new HoldSubscriber(), new StampSubscriber(), new AppendOnlySubscriber()${traits.map((name) => `, new ${name}()`).join("")}${tenancy === undefined ? "" : ", new TenantRequiredSubscriber()"}${encrypted ? ", new EncryptedFieldsSubscriber(container.get(FieldCipher), undefined, container.has(KeyProvider) ? container.get(KeyProvider) : undefined)" : ""}${outbox ? ", container.get(OutboxWriterService)" : ""}],`;
  return { imports, steps, subscribers };
}
