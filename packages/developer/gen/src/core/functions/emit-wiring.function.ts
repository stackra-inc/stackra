/**
 * Stackra file contract:
 * Purpose: `emitWiring`, the member's `#stackra/wiring` (`.stackra/gen/wiring.ts`): the module graph in topological
 *          order (with each dependency's module marked `from`), the platform classes the member injects, every
 *          binding with its kind, module, lifetime and constructor tokens, the config classes with their overrides,
 *          the driver table per port with lazy candidates (the member's own, and each declared package's table of a
 *          port its bindings reach, from that package's manifest `classes`, with the config row that selects one and
 *          a row per package config class injected, read from that package's manifest `config` section and its
 *          drivers' `config`, never guessed from a name; STA-1297, STA-1308) and the `DriverRegistry` augmentation
 *          keyed by port key for the member's own drivers,
 *          the `@Replaces` replacements and the partners read from type arguments (never a factory's: a `Factory<M>`
 *          extends `@stackra/database/testing`, which loads Vitest, so a factory pair is registered by the generated
 *          test setup and the seed entry only, `factoryPairsOf`; a runtime wiring that imported one loaded Vitest in
 *          the server and stopped a Worker at start with "Disallowed operation called within global scope", STA-3765),
 *          typed `satisfies Wiring`. A
 *          service's own drivers of a multi-bound port (`MULTI_BOUND_PORTS`: its `HealthIndicator`s) are contributions,
 *          one binding each that `getAll` lists and `/readyz` runs, never a driver table candidate (ADR 0457,
 *          STA-2877). Gen adds
 *          the bindings no class declares: one per per-model token (`repositoryOf(M)`, `journalOf(M)` with `[Locks]`),
 *          an Integration's `IntegrationRuntime`, an Agent's `AgentRuntime` (STA-903), each generated service client (`#stackra/clients/<service>`, with the
 *          `ClientTransport` the topology picks), the generated inbound webhook route, and the platform services of
 *          `PLATFORM_BINDINGS` where they are injected (`RequestContext` where `CustomFieldService` resolves; `RuleSetService`
 *          with its `repositoryOf(Revision)`), and in a service the `SERVER_CONTRIBUTIONS` of its declared packages: the
 *          `OriginGuard` and `CsrfGuard` request guards with the `app.cors` and `app.csrf` config rows, and the six
 *          `HealthIndicator` drivers `/readyz` runs with their package config rows (STA-1385), and the query cache's
 *          `QueryCacheEvictorListener` with `@stackra/cache` (STA-1445), which `@stackra/actions`' own wiring never binds,
 *          the pipeline's own ports for what a service declares (`pipelinePorts`, STA-2573), with the tenancy step,
 *          where one is reached, defaulting to tenancy's `region_guard` over a real placement map and to
 *          `tenant_standing_check` over a real standing source without one (`hasRealDriver`, STA-3545),
 *          the listener gen writes for each notification with an event trigger (`notificationListeners`, with the
 *          `Notifier` port it reaches, STA-3602),
 *          and the `ReplicaReads` driver table when a query reads a replica (`replicaReadsPorts`, STA-1504), and the
 *          cross-app relay (STA-1910): a consumer of a contract-only producer's events gets the inbox route
 *          (`InboundEventsController` over `RelayInboxService`) and its `outbox.relay_inbox` override from
 *          `#stackra/inbox`; a producer with a runway `events` block gets `CrossAppFanOut`, `CrossAppRelayService`,
 *          the `outbox.events_relay` override from `#stackra/events-relay` and the Postgres `DeliveryDriver`. A host's
 *          follow-the-system ports (`systemDriverDefaults`) are listed with their config rows and default to the
 *          driver of its runtime (STA-1535, STA-1536), unless a config field selects the port's driver: the container
 *          takes a default ahead of config, so there the field (whose schema default is the same driver) decides, as
 *          `ServiceTokensConfig.driver` picks `zitadel` or `client_credentials` (STA-3567); a web-and-native app also
 *          gets `nativeWiring`, whose defaults are the native drivers, for its native entry.
 * Boundary: pure. Derived from file paths, base classes and constructor parameter types at build time; no reflection
 *           and no string token. A driver is a lazy import, so a node-only driver never reaches a browser bundle; a
 *           package's candidate is listed only where a runtime of the member loads it (a service or worker no browser,
 *           native or desktop entry, and a service's engine wiring, which Node runs, no `/worker` entry either: those
 *           import `cloudflare:workers`, which only the Workers wiring may reach; an app no server, node or worker entry,
 *           and no native or desktop entry its targets lack, STA-2830, STA-2877); an abstract driver (a base the candidates extend) is never a candidate. In a package's wiring, which only its
 *           own tests register, a port with several candidates (selected or not) defaults to its `memory` driver, else
 *           to its one `./testing` driver, else to the one driver declared `Driver(Port, { testDefault: true })`; a
 *           service's or app's wiring gets a default only for its follow-the-system ports. A driver declared `{ internal: true }` is never a candidate. A package candidate's tokens from a
 *           library the member does not declare are left out, so the wiring never imports an undeclared library, and
 *           in a package's own wiring so are those from an undeclared `@stackra/*` package (its tests never build that
 *           candidate). The
 *           sections other packages own (extension points, seeders, ...) are added by those targets.
 *           The Workers variant (`variant: "worker"`, `.stackra/gen/wiring.worker.ts`, ADR 0542 decision 5) lists
 *           only the candidates `isWorkerLoadable` keeps: `.`, `/contracts` and `/worker` entries, and a `/node` or
 *           `/server` entry only when its manifest class (or the member's own driver) lists `worker` in `runtimes`; the
 *           engine wiring is unchanged by it. Given a `refusals` list, it also fails loudly where that filter would
 *           change a production choice: a port whose engine default (a follow-the-system or forced driver) or only
 *           driver a Worker cannot load, a driver Runway's config of a Workers environment selects that a Worker cannot
 *           load (`workerConfigValues`), a driver a config class's own default selects where a Workers environment
 *           leaves that field unset (the member's own initializer, a host override's, else the package manifest's
 *           `configDefault`; STA-3791), a choice the engine leaves open that the filter narrows to one driver (a
 *           `memory` store taken without a word), or a port the engine binds and the Worker cannot, each a
 *           `worker_driver_not_loadable` refusal naming the port and the driver (`workerDriverRefusal`); and, for a port
 *           that runs on Workers on one named driver only (`WORKER_PORT_GAPS`), a Workers environment that does not
 *           select it or does not put its secret in the Secrets Store (`workerOnlyDriverRefusals`).
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decisions 17 and 26); ADR 0263 (gen writes the wiring); ADR 0542 (decision 5; STA-3791); ADR 0227 2026-10-24 note
 *                     (build-time wiring from constructor types); registry v3.1 section 5 item 4; ADR 0308; ADR 0224;
 *                     ADR 0260 (decisions 3 and 6: an injected client over the transport the topology picks); ADR 0266
 *                     (memory first: a test's `useDrivers("memory")` finds the packages' memory candidates).
 */
import { snakeCase } from "@stackra/support";

import { BINDING_KINDS } from "#core/constants/binding-kinds.constant";
import { BOOT_SERVICES } from "#core/constants/boot-services.constant";
import { CLIENTS_SPECIFIER } from "#core/constants/clients-specifier.constant";
import { MODEL_TOKENS } from "#core/constants/model-tokens.constant";
import { MULTI_BOUND_PORTS } from "#core/constants/multi-bound-ports.constant";
import { CONTAINER_BUILT } from "#core/constants/container-built.constant";
import { PLATFORM_BINDINGS } from "#core/constants/platform-bindings.constant";
import { SERVER_CONTRIBUTIONS } from "#core/constants/server-contributions.constant";
import { WORKER_PORT_GAPS } from "#core/constants/worker-port-gaps.constant";
import { clientRuntimes } from "#core/functions/client-runtimes.function";
import { codeString } from "#core/functions/code-string.function";
import { configKeyOf } from "#core/functions/config-key-of.function";
import { driverName } from "#core/functions/driver-name.function";
import { generatedHeader } from "#core/functions/generated-header.function";
import { hasEncryptedFields } from "#core/functions/has-encrypted-fields.function";
import { hasRealDriver } from "#core/functions/has-real-driver.function";
import { importLines } from "#core/functions/import-lines.function";
import { modelKey } from "#core/functions/model-key.function";
import { notificationListeners } from "#core/functions/notification-listeners.function";
import { packageSpecifier } from "#core/functions/package-specifier.function";
import { pipelinePorts } from "#core/functions/pipeline-ports.function";
import { portKey } from "#core/functions/port-key.function";
import { replicaReadsPorts } from "#core/functions/replica-reads-ports.function";
import { moduleEdges } from "#core/functions/module-edges.function";
import { topological } from "#core/functions/topological.function";
import { rootModuleOf } from "#core/functions/root-module-of.function";
import { systemDriverDefaults } from "#core/functions/system-driver-defaults.function";
import { inboxProducersOf } from "#core/functions/inbox-producers-of.function";
import { isWorkerLoadable } from "#core/functions/is-worker-loadable.function";
import { webhookIntegrations } from "#core/functions/webhook-integrations.function";
import { workerConfigValues } from "#core/functions/worker-config-values.function";
import { workerDriverRefusal } from "#core/functions/worker-driver-refusal.function";
import { workerOnlyDriverRefusals } from "#core/functions/worker-only-driver-refusals.function";
import type { ClassRef } from "#core/types/class-ref.type";
import type { ClassValue } from "#core/types/class-value.type";
import type { DeclaredClass } from "#core/types/declared-class.type";
import type { GenError } from "#core/types/gen-error.type";
import type { MemberIR } from "#core/types/member-ir.type";
import type { TokenRef } from "#core/types/token-ref.type";

/** The lifetime codes and the `Lifetime` member that prints each. */
const LIFETIMES: Readonly<Record<string, string>> = {
  request: "Lifetime.Request",
  singleton: "Lifetime.Singleton",
  transient: "Lifetime.Transient",
};

/** The printed lifetime a kind takes when the class carries no `@Lifetime`: a bridge serves one request (ADR 0251). */
const KIND_LIFETIMES: Readonly<Record<string, string>> = { bridge: "Lifetime.Request" };

/** The one dependency gen gives an Integration that declares no constructor (ADR 0308). */
const INTEGRATION_RUNTIME: TokenRef = {
  class: { name: "IntegrationRuntime", from: "@stackra/integrations" },
};

/** The one dependency gen gives an Agent that declares no constructor: `Promptable`'s runtime (ADR 0100, STA-903). */
const AGENT_RUNTIME: TokenRef = { class: { name: "AgentRuntime", from: "@stackra/ai" } };

/** The constructor tokens of a class: its own, or the runtime its kind base takes (Integration, Agent). */
function depsOf(declared: DeclaredClass): readonly TokenRef[] {
  if (declared.deps.length > 0) return declared.deps;
  if (declared.kind === "integration") return [INTEGRATION_RUNTIME];
  if (declared.kind === "agent") return [AGENT_RUNTIME];
  return declared.deps;
}

/** The cross-app inbox service a consumer's inbox route takes (ADR 0511 decision 18, STA-1910). */
const RELAY_INBOX: ClassRef = { name: "RelayInboxService", from: "@stackra/outbox/node" };

/**
 * The field cipher a service with encrypted fields seals with: the port, its one implementation (a plain subclass in
 * contracts, which sits below the container, so no manifest lists it as a driver) and the key provider it seals under.
 */
const FIELD_CIPHER: ClassRef = { name: "FieldCipher", from: "@stackra/contracts" };
const AES_GCM_FIELD_CIPHER: ClassRef = {
  name: "AesGcmFieldCipherDriver",
  from: "@stackra/contracts",
};
const KEY_PROVIDER: ClassRef = { name: "KeyProvider", from: "@stackra/contracts" };

/** The producer services that fan events out to other apps and deliver them (ADR 0511 decision 12, STA-1910). */
const CROSS_APP_PRODUCER: readonly ClassRef[] = [
  { name: "CrossAppFanOut", from: "@stackra/outbox/node" },
  { name: "CrossAppRelayService", from: "@stackra/outbox/node" },
];

/**
 * The generated config overrides of the cross-app relay, by config class of `@stackra/outbox`: the consumer's inbox
 * table (`#stackra/inbox`) and the producer's runway `events` blocks (`#stackra/events-relay`).
 */
function relayConfigs(ir: MemberIR): { readonly key: string; readonly override: ClassRef }[] {
  return [
    ...(inboxProducersOf(ir).length > 0
      ? [
          {
            key: "outbox.relay_inbox",
            override: { name: "RelayInboxConfig", from: "#stackra/inbox" },
          },
        ]
      : []),
    ...(ir.layout === "service" && ir.eventsRelay !== undefined
      ? [
          {
            key: "outbox.events_relay",
            override: { name: "EventsRelayConfig", from: "#stackra/events-relay" },
          },
        ]
      : []),
  ];
}

/** The one dependency of a generated service client: the transport driver the topology picks (ADR 0260 d6). */
const CLIENT_TRANSPORT: ClassRef = { name: "ClientTransport", from: "@stackra/clients/contracts" };

/** The constructor tokens of a platform service or a generated client gen binds, when `target` is one. */
function platformDeps(target: ClassRef): readonly (ClassRef | TokenRef)[] | undefined {
  if (target.from.startsWith(CLIENTS_SPECIFIER)) return [CLIENT_TRANSPORT];
  for (const [key, deps] of Object.entries(PLATFORM_BINDINGS)) {
    const [pkg = "", name] = key.split("#");
    if (name === target.name && (target.from === pkg || target.from.startsWith(`${pkg}/`)))
      return deps;
  }
  return undefined;
}

/** Whether `value` is a class written as a value. */
function isClassValue(value: unknown): value is ClassValue {
  return typeof value === "object" && value !== null && "$class" in value;
}

/** A member class as a reference generated files import. */
function own(declared: DeclaredClass): ClassRef {
  return { name: declared.name, from: declared.importPath };
}

/**
 * Whether `declared` is a `SERVER_CONTRIBUTIONS` binding of the member's own package: a service that declares the
 * contribution's package binds it, so the owning package's wiring never does (nor links its tokens' drivers). A
 * contributed driver stays a candidate of its own port's table.
 */
function contributed(ir: MemberIR, declared: DeclaredClass): boolean {
  return SERVER_CONTRIBUTIONS.some(
    ({ provide }) => provide.name === declared.name && packageOf(provide.from) === ir.package,
  );
}

/**
 * Whether `declared` is a service's own driver of a multi-bound port (`MULTI_BOUND_PORTS`, `HealthIndicator`): gen
 * binds it as a contribution, which `getAll(Port)` lists beside the others, instead of making it one candidate of a
 * driver table config narrows to one. A package's own driver of such a port stays a candidate (its tests pick it).
 */
function contributesToPort(ir: MemberIR, declared: DeclaredClass): boolean {
  const partner = declared.partner;
  return (
    ir.layout === "service" &&
    declared.kind === "driver" &&
    declared.abstract !== true &&
    declared.options["internal"] !== true &&
    partner !== undefined &&
    MULTI_BOUND_PORTS.some(
      (port) => port.name === partner.name && packageOf(partner.from) === port.from,
    )
  );
}

/** An array literal of printed items. */
function list(items: readonly string[]): string {
  return `[${items.join(", ")}]`;
}

/** One driver candidate: its name (the file prefix), its class and its constructor tokens. */
interface Candidate {
  readonly name: string;
  readonly type: ClassRef;
  readonly deps: readonly TokenRef[];
  /** `Driver(Port, { testDefault: true })`: the member's own tests take it when nothing else decides. */
  readonly testDefault?: boolean;
  /** `Driver(Port, { runtimes })`: the server runtimes a `./node` driver also runs on (ADR 0542 decision 5). */
  readonly runtimes?: readonly string[];
}

/**
 * Whether `port` runs on Workers on one named driver only (a `WORKER_PORT_GAPS` row with `workers`, `KeyProvider` on
 * `secret`): `workerOnlyDriverRefusals` checks its Workers environments, so the config-default check skips it.
 */
function workerOnly(port: string): boolean {
  return Object.hasOwn(WORKER_PORT_GAPS, port) && WORKER_PORT_GAPS[port]?.workers !== undefined;
}

/** Whether `candidate` is a production driver: a `./testing` fake is never one, on the engine or on Workers. */
function isProduction(candidate: Candidate): boolean {
  return !candidate.type.from.startsWith("#testing/") && !candidate.type.from.endsWith("/testing");
}

/** A declared package's driver candidate, with the `./node` entry a portable `./worker` driver also has. */
interface PackageCandidate extends Candidate {
  /** The `./node` entry that exports the class too (ADR 0127 2026-10-26 note), from the manifest's `node`. */
  readonly node?: string;
}

/** The drivers of one port in the wiring, with the names the member itself declares. */
interface PortTable {
  readonly port: ClassRef;
  readonly key: string;
  readonly candidates: Candidate[];
  readonly own: string[];
  selectedBy?: string | undefined;
  /** The candidate the package's selecting config field defaults to (its manifest's `configDefault`, STA-3791). */
  configDefault?: string | undefined;
}

/** A package's driver table as its manifest records it (STA-1297). */
interface PackageTable {
  readonly candidates: PackageCandidate[];
  selectedBy?: string | undefined;
  /** The candidate the selecting config field takes when nothing sets it, as the manifest records it (STA-3791). */
  configDefault?: string | undefined;
  config?: ClassRef | undefined;
}

/** Whether `value` is a class reference as a manifest writes one. */
function isClassRef(value: unknown): value is ClassRef {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as ClassRef).name === "string" &&
    typeof (value as ClassRef).from === "string"
  );
}

/** A token as a manifest writes it (`{ class: { name, from }, named?, of? }`), or undefined. */
function tokenOf(value: unknown): TokenRef | undefined {
  if (typeof value !== "object" || value === null) return undefined;
  const { class: type, named: name, of } = value as Record<string, unknown>;
  if (!isClassRef(type)) return undefined;
  return {
    class: { name: type.name, from: type.from },
    ...(typeof name === "string" ? { named: name } : {}),
    ...(isClassRef(of) ? { of: { name: of.name, from: of.from } } : {}),
  };
}

/** The package a bare specifier names: `@mikro-orm/postgresql` of `@mikro-orm/postgresql/x`, `zod` of `zod/v4`. */
function packageOf(specifier: string): string {
  const parts = specifier.split("/");
  return (specifier.startsWith("@") ? parts.slice(0, 2) : parts.slice(0, 1)).join("/");
}

/**
 * Whether the member's wiring may import a package candidate's token from `from`: a subpath import, a package the
 * member declares, or, in a service's or an app's wiring, any `@stackra/*` package (an undeclared one is refused as
 * `generated_dependency_missing`, since that host builds the candidate it selects). A package's own wiring builds only
 * its tests' default driver, so a candidate that reaches a package it does not declare (the outbox's `postgres`
 * `ChangeFeed` and its `Database` in `@stackra/data-transfer`) never makes it import that package. An IR without
 * `packages` (built by hand) imports anything.
 */
function importable(ir: MemberIR, from: string): boolean {
  if (ir.packages === undefined || /^[#.]/.test(from)) return true;
  const name = packageOf(from);
  if (name === ir.package || ir.packages.includes(name)) return true;
  return from.startsWith("@stackra/") && ir.layout !== "package";
}

/**
 * The services the declared packages' manifests list (`services`), by `<package>#<class>`: their constructor tokens,
 * so a host binds one it injects (STA-1686). A service with a token the member cannot import is left out, as a driver
 * candidate's tokens are; a manifest that predates `services` contributes nothing.
 */
function dependencyServices(ir: MemberIR): Map<string, readonly TokenRef[]> {
  const services = new Map<string, readonly TokenRef[]>();
  for (const { package: name, manifest } of ir.dependencies) {
    if (manifest.kind === "app" || !Array.isArray(manifest["services"])) continue;
    for (const entry of manifest["services"] as unknown[]) {
      const { class: type, deps } = (entry ?? {}) as Record<string, unknown>;
      if (typeof type !== "string") continue;
      const tokens = (Array.isArray(deps) ? deps : [])
        .map(tokenOf)
        .filter((dep): dep is TokenRef => dep !== undefined);
      const reachable = tokens.every(
        (dep) =>
          importable(ir, dep.class.from) && (dep.of === undefined || importable(ir, dep.of.from)),
      );
      if (reachable) services.set(`${name}#${type}`, tokens);
    }
  }
  return services;
}

/**
 * The driver tables the declared packages' manifests record, by port key: each candidate's class, entry and tokens
 * (`classes`) and the config that selects one. The manifest is the one source (gen's AGENTS.md); a package whose
 * manifest predates `classes` contributes nothing. A candidate with a token from a library the member does not
 * declare (`PostgreSqlMikroORM` of the database's `postgres` driver) is listed without tokens: the member cannot
 * import that library, and such a driver is started by its own package (`PostgresDatabaseDriver.connect`), never
 * built by the container. So is, in a package's own wiring, one with a token from a `@stackra/*` package the
 * package does not declare (`Storage` of the cache's `storage` driver in `@stackra/database`): its tests take the
 * port's default driver, never that one.
 */
function dependencyDriverTables(ir: MemberIR): Map<string, PackageTable> {
  const tables = new Map<string, PackageTable>();
  for (const { manifest } of ir.dependencies) {
    if (manifest.kind === "app") continue;
    for (const driver of manifest.drivers ?? []) {
      const classes = driver["classes"];
      if (typeof classes !== "object" || classes === null) continue;
      const table = tables.get(driver.key) ?? { candidates: [] };
      for (const [name, value] of Object.entries(classes as Record<string, unknown>)) {
        const {
          class: type,
          from,
          node,
          deps,
          runtimes,
        } = (value ?? {}) as Record<string, unknown>;
        if (typeof type !== "string" || typeof from !== "string") continue;
        if (table.candidates.some((known) => known.name === name)) continue;
        const tokens = (Array.isArray(deps) ? deps : [])
          .map(tokenOf)
          .filter((dep): dep is TokenRef => dep !== undefined);
        const reachable = tokens.every(
          (dep) =>
            importable(ir, dep.class.from) && (dep.of === undefined || importable(ir, dep.of.from)),
        );
        table.candidates.push({
          name,
          type: { name: type, from },
          deps: reachable ? tokens : [],
          ...(Array.isArray(runtimes)
            ? { runtimes: runtimes.filter((item): item is string => typeof item === "string") }
            : {}),
          ...(typeof node === "string" ? { node } : {}),
        });
      }
      const selectedBy = driver["selectedBy"];
      if (typeof selectedBy === "string") table.selectedBy ??= selectedBy;
      // A manifest that predates `configDefault` gives none, and the Workers wiring then checks no config default.
      const configDefault = driver["configDefault"];
      if (typeof configDefault === "string") table.configDefault ??= configDefault;
      const { class: configClass, from: configFrom } = (driver["config"] ?? {}) as Record<
        string,
        unknown
      >;
      if (typeof configClass === "string" && typeof configFrom === "string")
        table.config ??= { name: configClass, from: configFrom };
      tables.set(driver.key, table);
    }
  }
  return tables;
}

/**
 * The config classes the declared packages' manifests list, as `<member>#<Class>` to config key: each package's
 * `config` section and each driver's selecting `config` (STA-1308). A name is never guessed from its `Config` suffix.
 */
function dependencyConfigs(ir: MemberIR): Map<string, string> {
  const configs = new Map<string, string>();
  for (const { manifest } of ir.dependencies) {
    if (manifest.kind === "app") continue;
    const section = Array.isArray(manifest["config"]) ? (manifest["config"] as unknown[]) : [];
    for (const item of section) {
      const { key, class: type } = (item ?? {}) as Record<string, unknown>;
      if (typeof key === "string" && typeof type === "string")
        configs.set(`${manifest.member}#${type}`, key);
    }
    for (const driver of manifest.drivers ?? []) {
      const { class: type } = (driver["config"] ?? {}) as Record<string, unknown>;
      const name = `${manifest.member}#${String(type)}`;
      if (typeof type === "string" && !configs.has(name))
        configs.set(name, configKeyOf(type, manifest.member));
    }
  }
  return configs;
}

/**
 * The wiring file of `ir`.
 *
 * @param ir - the member read by discovery.
 * @param variant - `engine` (the default, `.stackra/gen/wiring.ts`) or `worker` (`.stackra/gen/wiring.worker.ts`:
 *        only the candidates a Worker loads, ADR 0542 decision 5).
 * @param refusals - with the `worker` variant, receives a `worker_driver_not_loadable` refusal for every port whose
 *        production driver the Workers filter drops; the caller writes nothing when one is there. The printed wiring
 *        is the same with or without it.
 * @example
 * emitWiring(ir); // the content of `.stackra/gen/wiring.ts`
 * const refusals: GenError[] = [];
 * emitWiring(ir, "worker", refusals); // the content of `.stackra/gen/wiring.worker.ts`; refusals filled
 */
export function emitWiring(
  ir: MemberIR,
  variant: "engine" | "worker" = "engine",
  refusals?: GenError[],
): string {
  /** Whether the target's runtime loads `candidate` (the Workers rule, else the member's runtimes). */
  const loads = (candidate: Candidate): boolean =>
    variant === "worker"
      ? isWorkerLoadable(candidate.type.from, candidate.runtimes)
      : isLoadable(ir, candidate.type.from);
  /** Whether the engine wiring of the same member lists `candidate`, so a driver the Workers filter drops is known. */
  const engineLoads = (candidate: Candidate): boolean => isLoadable(ir, candidate.type.from);
  /** Workers variant: per port key, the production candidates the engine lists and the Worker filter dropped. */
  const dropped = new Map<string, Candidate[]>();
  /** Workers variant: the package ports a binding reaches whose every production candidate the filter dropped. */
  const unbound = new Map<string, { readonly port: ClassRef; readonly lost: Candidate[] }>();
  const imports = new Map<string, Map<string, boolean>>();
  const local = new Map<string, string>();
  const use = (from: string, name: string, typeOnly = false): void => {
    const names = imports.get(from) ?? new Map<string, boolean>();
    names.set(name, typeOnly && (names.get(name) ?? true));
    imports.set(from, names);
  };
  /** The local name a class is printed by, importing it once; a clash gets the module key as a prefix. */
  const ref = (target: ClassRef, prefix = "Imported"): string => {
    const key = `${target.from}#${target.name}`;
    const known = local.get(key);
    if (known !== undefined) return known;
    const taken = new Set(local.values());
    let name = target.name;
    if (taken.has(name)) name = `${prefix}${target.name}`;
    for (let index = 2; taken.has(name); index += 1) name = `${prefix}${target.name}${index}`;
    local.set(key, name);
    use(target.from, name === target.name ? target.name : `${target.name} as ${name}`);
    return name;
  };
  const token = (dep: TokenRef): string => {
    if (dep.of !== undefined) return `${ref(dep.of)}(${ref(dep.class)})`;
    const port = ref(dep.class);
    if (dep.named === undefined) return port;
    use("@stackra/container", "named");
    return `named(${port}, ${JSON.stringify(dep.named)})`;
  };

  use("@stackra/container", "Wiring", true);
  const lines: string[] = [];
  const root = rootModuleOf(ir);
  const rootName = root === undefined ? undefined : ref(root);
  // A config override keeps its plain name and its base is `Base<Name>` (ADR 0305), so both are named before a
  // binding that injects the base can take the plain name.
  for (const declared of ir.classes)
    if (declared.kind === "config" && declared.base !== undefined && !declared.base.own) {
      ref(own(declared));
      ref(declared.base, "Base");
    }
  // The cross-app relay's generated overrides take the plain names too (STA-1910).
  const relayConfigLines = relayConfigs(ir).map(({ key, override }) => {
    const name = ref(override);
    return `    { key: ${JSON.stringify(key)}, provide: ${ref({ name: override.name, from: "@stackra/outbox" }, "Base")}, override: ${name} },`;
  });

  // Modules, own then each dependency's, in dependency order.
  const edges = moduleEdges(ir);
  const moduleLines: string[] = [];
  for (const key of topological(ir.modules, edges)) {
    const moduleClass = ir.classes.find(
      (declared) => declared.kind === "module" && declared.module === key,
    );
    const exported = moduleClass?.options["exports"];
    const exports = Array.isArray(exported)
      ? exported.filter(isClassValue).map((value) => ref({ name: value.$class, from: value.from }))
      : [];
    const type =
      moduleClass !== undefined ? ref(own(moduleClass)) : key === ir.member ? rootName : undefined;
    moduleLines.push(
      `    ${key}: { exports: ${list(exports)}, dependsOn: ${list((edges.get(key) ?? []).map((edge) => JSON.stringify(edge)))}` +
        `${type !== undefined ? `, type: ${type}` : ""} },`,
    );
  }
  // A dependency whose member key is one of the member's own module keys (an OS `payments` service over
  // `@stackra/payments`) is keyed by its package name, so the graph never holds one key twice (STA-1666).
  const dependencyKeys = new Map(
    ir.dependencies.map(({ package: name, manifest }) => [
      manifest.member,
      ir.modules.includes(manifest.member) ? name : manifest.member,
    ]),
  );
  for (const { package: name, manifest } of ir.dependencies) {
    const entry = manifest.modules?.find((candidate) => candidate.key === manifest.member);
    // A module class without its `file` is generated inside the dependency and exported by no entry.
    if (entry?.class === undefined || typeof entry["file"] !== "string" || manifest.kind === "app")
      continue;
    const type = ref({ name: entry.class, from: packageSpecifier(name, entry["file"]) });
    const key = dependencyKeys.get(manifest.member) ?? manifest.member;
    const dependencyEdges = entry.dependsOn.map((edge) =>
      JSON.stringify(dependencyKeys.get(edge) ?? edge),
    );
    moduleLines.push(
      `    ${key === manifest.member ? key : JSON.stringify(key)}: { exports: [], dependsOn: ${list(dependencyEdges)}, ` +
        `from: ${JSON.stringify(name)}, type: ${type} },`,
    );
  }

  // Bindings and the platform set: constructor tokens from @stackra packages. The member's own classes, then the
  // listener gen writes for each notification (`#stackra/notifications`, STA-3602).
  const platform: string[] = [];
  const bindingLines: string[] = [];
  const generatedListeners = notificationListeners(ir);
  for (const declared of [...ir.classes, ...generatedListeners]) {
    if (!BINDING_KINDS.includes(declared.kind) || contributed(ir, declared)) continue;
    const deps = depsOf(declared);
    for (const dep of deps)
      if (
        dep.class.from.startsWith("@stackra/") &&
        dep.named === undefined &&
        dep.of === undefined &&
        !platform.includes(ref(dep.class))
      )
        platform.push(ref(dep.class));
    const lifetime =
      declared.lifetime === undefined
        ? KIND_LIFETIMES[declared.kind]
        : LIFETIMES[declared.lifetime];
    if (lifetime !== undefined) use("@stackra/container", "Lifetime");
    bindingLines.push(
      `    { module: ${JSON.stringify(declared.module)}, kind: ${JSON.stringify(declared.kind)}, provide: ${ref(own(declared))}` +
        `${lifetime !== undefined ? `, lifetime: ${lifetime}` : ""}, deps: ${list(deps.map(token))} },`,
    );
  }

  // A service's own drivers of a multi-bound port (its `HealthIndicator`s) are contributions: one binding each, so the
  // runtime's `getAll(HealthIndicator)` lists them with the packages' indicators and `/readyz` runs them (ADR 0457).
  // A Workers wiring binds only the ones a Worker loads.
  for (const declared of ir.classes) {
    if (!contributesToPort(ir, declared)) continue;
    const runtimes = declared.options["runtimes"];
    const candidate: Candidate = {
      name: declared.name,
      type: own(declared),
      deps: declared.deps,
      ...(Array.isArray(runtimes)
        ? { runtimes: runtimes.filter((item): item is string => typeof item === "string") }
        : {}),
    };
    if (!loads(candidate)) continue;
    const deps = depsOf(declared);
    for (const dep of deps)
      if (
        dep.class.from.startsWith("@stackra/") &&
        dep.named === undefined &&
        dep.of === undefined &&
        !platform.includes(ref(dep.class))
      )
        platform.push(ref(dep.class));
    bindingLines.push(
      `    { module: ${JSON.stringify(declared.module)}, kind: "service", provide: ${ref(own(declared))}, deps: ${list(deps.map(token))} },`,
    );
  }

  // A hosted package module's actions and queries are its surface, so the host binds each one whether or not a class
  // injects it (a test or a client calls it by class), with its constructor tokens from the manifest's `services`; a
  // service host binds its raw controllers too.
  const hostedTokens: { readonly module: string; readonly dep: TokenRef }[] = [];
  const hostedKeys: string[] = [];
  const hostedServices = dependencyServices(ir);
  for (const { package: name, manifest } of ir.dependencies) {
    const entry = manifest.modules?.find((candidate) => candidate.key === manifest.member);
    if (entry?.class === undefined || typeof entry["file"] !== "string" || manifest.kind === "app")
      continue;
    const key = dependencyKeys.get(manifest.member) ?? manifest.member;
    const surface = Array.isArray(manifest["actions"]) ? (manifest["actions"] as unknown[]) : [];
    for (const declared of surface) {
      const { class: type, kind } = (declared ?? {}) as Record<string, unknown>;
      if (typeof type !== "string" || (kind !== "action" && kind !== "query")) continue;
      const services = Array.isArray(manifest["services"])
        ? (manifest["services"] as unknown[])
        : [];
      const listed = services.find(
        (candidate) => ((candidate ?? {}) as Record<string, unknown>)["class"] === type,
      ) as Record<string, unknown> | undefined;
      const tokens = hostedServices.get(`${name}#${type}`);
      if (listed === undefined || typeof listed["from"] !== "string" || tokens === undefined)
        continue;
      bindingLines.push(
        `    { module: ${JSON.stringify(key)}, kind: ${JSON.stringify(kind)}, provide: ${ref({ name: type, from: listed["from"] })}, deps: ${list(tokens.map(token))} },`,
      );
      for (const dep of tokens) hostedTokens.push({ module: key, dep });
      hostedKeys.push(`:${listed["from"]}#${type}`);
    }
    // Its raw controllers (a `services` row with a `path`), which the host's Encore adapter serves.
    if (ir.layout !== "service" || !Array.isArray(manifest["services"])) continue;
    for (const listed of manifest["services"] as unknown[]) {
      const { class: type, from, path } = (listed ?? {}) as Record<string, unknown>;
      const tokens = hostedServices.get(`${name}#${String(type)}`);
      if (typeof type !== "string" || typeof from !== "string" || typeof path !== "string")
        continue;
      if (tokens === undefined) continue; // a token the host cannot import, as for a hosted action
      bindingLines.push(
        `    { module: ${JSON.stringify(key)}, kind: "controller", provide: ${ref({ name: type, from })}, deps: ${list(tokens.map(token))} },`,
      );
      for (const dep of tokens) hostedTokens.push({ module: key, dep });
      hostedKeys.push(`:${from}#${type}`);
    }
  }

  // A config class's key: an override keeps its base's key (ADR 0294 decision 20), read from the base package's
  // manifest, else derived from the base's own member.
  const packageConfigs = dependencyConfigs(ir);
  const memberOf = (from: string): string =>
    ir.dependencies.find(
      (candidate) => from === candidate.package || from.startsWith(`${candidate.package}/`),
    )?.manifest.member ?? snakeCase(from.replace(/^@[^/]+\//, "").split("/")[0] ?? from);
  const configKeyFor = (declared: (typeof ir.classes)[number]): string => {
    if (declared.base === undefined || declared.base.own)
      return configKeyOf(declared.name, ir.member);
    const { name, from } = declared.base;
    const member = memberOf(from);
    return packageConfigs.get(`${member}#${name}`) ?? configKeyOf(name, member);
  };
  /**
   * The driver a `config:<key>.<field>` selector takes when no Runway value sets the field (STA-3791): the member's own
   * constant initializer for it (in its own config class's schema, or in a host override of a package config, whose
   * shape holds the most derived initializer), else the package's default as its manifest records it; undefined when
   * neither names one, so nothing is guessed.
   */
  const configDefaultOf = (
    select: string,
    packageDefault: string | undefined,
  ): string | undefined => {
    const reference = select.slice("config:".length);
    const dot = reference.lastIndexOf(".");
    const key = reference.slice(0, dot);
    const name = reference.slice(dot + 1);
    for (const declared of ir.classes) {
      if (declared.kind !== "config" || configKeyFor(declared) !== key) continue;
      const schema = declared.options["schema"];
      const shape =
        declared.base !== undefined && !declared.base.own
          ? declared.name
          : isClassValue(schema)
            ? schema.$class
            : undefined;
      const value = ir.shapes
        .find((candidate) => candidate.name === shape)
        ?.fields.find((field) => field.name === name)?.default?.value;
      if (typeof value === "string") return value;
    }
    return packageDefault;
  };

  // Config classes and their host overrides.
  const configLines: string[] = [];
  for (const declared of ir.classes.filter((candidate) => candidate.kind === "config")) {
    const override = declared.base !== undefined && !declared.base.own;
    const key = configKeyFor(declared);
    const provide =
      override && declared.base !== undefined ? ref(declared.base, "Base") : ref(own(declared));
    const schema = declared.options["schema"];
    const env = declared.options["env"];
    configLines.push(
      `    { key: ${JSON.stringify(key)}, provide: ${provide}` +
        `${override ? `, override: ${ref(own(declared))}` : ""}` +
        `${isClassValue(schema) ? `, schema: ${ref({ name: schema.$class, from: schema.from })}` : ""}` +
        `${typeof env === "object" && env !== null ? `, env: ${JSON.stringify(env)}` : ""} },`,
    );
  }

  configLines.push(...relayConfigLines);

  // Drivers per port: the member's own, then (in the worklist below) each declared package's table of a port the
  // member's bindings reach, read from that package's manifest (STA-1297). And the config fields that select them.
  const ports = new Map<string, PortTable>();
  for (const declared of ir.classes) {
    // An abstract driver is a base the candidates extend, never one itself; an internal one no host may select.
    // A service's own driver of a multi-bound port is a contribution, bound above, never a candidate here.
    if (
      declared.kind !== "driver" ||
      declared.partner === undefined ||
      declared.abstract === true ||
      declared.options["internal"] === true ||
      contributesToPort(ir, declared)
    )
      continue;
    const port: ClassRef = { name: declared.partner.name, from: declared.partner.from };
    const member = port.from.startsWith("#")
      ? ir.member
      : (ir.dependencies.find(
          (candidate) =>
            port.from === candidate.package || port.from.startsWith(`${candidate.package}/`),
        )?.manifest.member ?? ir.member);
    const key = portKey(member, port.name);
    const entry = ports.get(key) ?? { port, key, candidates: [], own: [] };
    const name = driverName(declared.file, port.name, member);
    const runtimes = declared.options["runtimes"];
    const candidate = {
      name,
      type: own(declared),
      deps: declared.deps,
      ...(declared.options["testDefault"] === true ? { testDefault: true } : {}),
      ...(Array.isArray(runtimes)
        ? { runtimes: runtimes.filter((item): item is string => typeof item === "string") }
        : {}),
    };
    // A client entry's driver of the same name (the native `PosthogAnalyticsDriver`, extending the core one) is a
    // platform variant, not a second candidate: the member's own wiring keeps the neutral one, since two keys of one
    // name are TS1117 and the last would win at run time (STA-1605).
    const known = entry.candidates.findIndex((existing) => existing.name === name);
    if (known === -1) entry.candidates.push(candidate);
    else if (
      isClientPath(entry.candidates[known]?.type.from ?? "") &&
      !isClientPath(candidate.type.from)
    )
      entry.candidates[known] = candidate;
    entry.own.push(name);
    ports.set(key, entry);
  }
  // A service with encrypted fields: its boot builds the EncryptedFieldsSubscriber from FieldCipher, whose one
  // implementation gen names here, over the KeyProvider the worklist below links (STA-2664 (l)).
  const encrypted = ir.layout === "service" && hasEncryptedFields(ir);
  const cipherKey = portKey("contracts", FIELD_CIPHER.name);
  if (encrypted && !ports.has(cipherKey))
    ports.set(cipherKey, {
      port: FIELD_CIPHER,
      key: cipherKey,
      candidates: [
        { name: "aes_gcm", type: AES_GCM_FIELD_CIPHER, deps: [{ class: KEY_PROVIDER }] },
      ],
      own: [],
    });
  const selectors = new Map<string, { selectedBy?: string; named?: string }>();
  for (const declared of ir.classes.filter((candidate) => candidate.kind === "config")) {
    const schema = declared.options["schema"];
    const shape = isClassValue(schema)
      ? ir.shapes.find((candidate) => candidate.name === schema.$class)
      : undefined;
    const key = configKeyFor(declared);
    for (const field of shape?.fields ?? []) {
      const selector =
        field.type.kind === "driver_name"
          ? "selectedBy"
          : field.type.kind === "record" && field.type.value.kind === "driver_name"
            ? "named"
            : undefined;
      const port =
        field.type.kind === "driver_name"
          ? field.type.port
          : field.type.kind === "record" && field.type.value.kind === "driver_name"
            ? field.type.value.port
            : undefined;
      if (selector === undefined || port === undefined) continue;
      const current = selectors.get(port) ?? {};
      const value = `config:${key}.${field.name}`;
      selectors.set(
        port,
        selector === "selectedBy"
          ? { ...current, selectedBy: value }
          : { ...current, named: value },
      );
    }
  }

  // The declared packages' driver tables by port key, and the member of each package (STA-1297).
  const packageTables = dependencyDriverTables(ir);
  const configKeys = new Set(configLines.map((line) => /key: "([^"]+)"/.exec(line)?.[1]));
  const linked = new Set<string>();
  /** The tokens `dep` brings: its package's driver table and a package config row (STA-1297). */
  const link = (dep: TokenRef): readonly TokenRef[] => {
    const from = dep.class.from;
    if (dep.of !== undefined || from.startsWith("#") || from.startsWith(".")) return [];
    const brought: TokenRef[] = [];
    // A package config class (its manifest lists it) a binding or a driver injects: its row, unless the member
    // overrides it.
    const configKey = packageConfigs.get(`${memberOf(from)}#${dep.class.name}`);
    if (configKey !== undefined) {
      if (!configKeys.has(configKey)) {
        configKeys.add(configKey);
        configLines.push(
          `    { key: ${JSON.stringify(configKey)}, provide: ${ref(dep.class, "Base")} },`,
        );
      }
      return brought;
    }
    const key = portKey(memberOf(from), dep.class.name);
    const table = packageTables.get(key);
    if (table === undefined || linked.has(key)) return brought;
    linked.add(key);
    // A server never runs a browser, React Native or Electron driver, and an app never runs a server or Node one (nor
    // a native or desktop one its targets lack), so each wiring lists only what its runtimes load: a port left with
    // none (`SignInBrowser` on a server or a web app) stays out, and a port left with one (`ClientSession` in a web
    // app) needs no selector, else the boot fails choosing a driver nothing on that runtime asks for (STA-2830). A
    // portable `./worker` driver its package also exports from `./node` (Turnstile, ADR 0127 2026-10-26 note) is
    // listed from `./node` where the engine wiring loads no `./worker` entry, so a service keeps it and the port never
    // falls back to its memory driver alone (STA-1605); the Workers wiring keeps the `./worker` entry.
    const candidates = table.candidates.flatMap(({ node, ...candidate }): Candidate[] => {
      if (loads(candidate)) return [candidate];
      if (variant === "worker" || node === undefined) return [];
      const moved = { ...candidate, type: { ...candidate.type, from: node } };
      return loads(moved) ? [moved] : [];
    });
    // On Workers, what the filter took away from what the engine lists, so a lost production driver refuses below
    // instead of leaving a quieter driver in its place or the port unbound.
    if (variant === "worker") {
      const lost = table.candidates.filter(
        (candidate) => isProduction(candidate) && engineLoads(candidate) && !loads(candidate),
      );
      if (lost.length > 0) dropped.set(key, [...(dropped.get(key) ?? []), ...lost]);
      if (candidates.length === 0 && lost.length > 0) unbound.set(key, { port: dep.class, lost });
    }
    if (candidates.length === 0) return brought;
    const entry = ports.get(key) ?? { port: dep.class, key, candidates: [], own: [] };
    for (const candidate of candidates)
      if (!entry.candidates.some((known) => known.name === candidate.name)) {
        entry.candidates.push(candidate);
        brought.push(...candidate.deps);
      }
    entry.selectedBy ??= table.selectedBy;
    entry.configDefault ??= table.configDefault;
    if (table.config !== undefined) brought.push({ class: table.config });
    ports.set(key, entry);
    return brought;
  };

  // Bindings gen adds: one per per-model token, the inbound webhook route, and each platform service it knows where
  // it is injected. A worklist, so `journalOf(M)` brings `Locks` with it.
  const used: { readonly module: string; readonly dep: TokenRef }[] = [];
  // A seeder is no binding (the setup registers its tokens for `.seed()`), but what it injects must be bound: a minimal
  // seeder's `SettingsPackService` is wired by nothing else (os#256).
  // A generated notification listener reaches the `Notifier` port, so its driver table is written (STA-3602).
  for (const declared of [...ir.classes, ...generatedListeners])
    if (
      (BINDING_KINDS.includes(declared.kind) && !contributed(ir, declared)) ||
      declared.kind === "driver" ||
      declared.kind === "seeder"
    )
      for (const dep of depsOf(declared)) used.push({ module: declared.module, dep });
  used.push(...hostedTokens);
  if (webhookIntegrations(ir).length > 0) {
    const receiver: TokenRef = { class: { name: "WebhookReceiver", from: "@stackra/webhooks" } };
    const route = ref({ name: "InboundWebhooksController", from: "#stackra/webhooks" });
    bindingLines.push(
      `    { module: ${JSON.stringify(ir.member)}, kind: "controller", provide: ${route}, deps: [${token(receiver)}] },`,
    );
    used.push({ module: ir.member, dep: receiver });
  }
  // The cross-app inbox route of a consumer of a contract-only producer (ADR 0511 decision 18).
  if (inboxProducersOf(ir).length > 0) {
    const inbox: TokenRef = { class: RELAY_INBOX };
    const route = ref({ name: "InboundEventsController", from: "#stackra/inbox" });
    bindingLines.push(
      `    { module: ${JSON.stringify(ir.member)}, kind: "controller", provide: ${route}, deps: [${token(inbox)}] },`,
    );
    used.push({ module: ir.member, dep: inbox });
  }
  // A producer's fan-out and cross-app relay, from its runway `events` blocks (ADR 0511 decision 12).
  const producer = ir.layout === "service" && ir.eventsRelay !== undefined;
  const inbox = inboxProducersOf(ir).length > 0;
  const placed = hasRealDriver(ir, "TenantPlacement");
  if (producer)
    for (const service of CROSS_APP_PRODUCER)
      used.push({ module: ir.member, dep: { class: service } });
  const contributedConfigs: { readonly key: string; readonly provide: ClassRef }[] = [];
  // A service's request guards and health indicators, from each declared package (STA-1385), with their config rows.
  if (ir.layout === "service") {
    const declares = (name: string): boolean =>
      (ir.packages ?? []).includes(name) ||
      ir.dependencies.some((dependency) => dependency.package === name);
    for (const contribution of SERVER_CONTRIBUTIONS) {
      if (!declares(contribution.package)) continue;
      const tokens = contribution.deps.map((dep): TokenRef => ({ class: dep }));
      bindingLines.push(
        `    { module: ${JSON.stringify(ir.member)}, kind: "service", provide: ${ref(contribution.provide)}, deps: ${list(tokens.map(token))} },`,
      );
      contributedConfigs.push(...contribution.configs);
      for (const dep of tokens) used.push({ module: ir.member, dep });
    }
    // The pipeline resolves ReplicaReads optionally, so a replica query's port is reached here (STA-1504).
    for (const dep of replicaReadsPorts(ir)) used.push({ module: ir.member, dep });
    // The ports the pipeline itself requires for what the service declares, injected or not (STA-2573).
    for (const dep of pipelinePorts(ir)) used.push({ module: ir.member, dep });
    // What the generated boot resolves for a declared package; nothing injects it, so without these rows boot stops
    // at "Nothing binds OutboxWriterService" (STA-2664 (n)).
    // A `whenDeclared` row binds a service only where the member declares every package its tokens come from, so
    // gen never refuses a service that does not use it (the scheduler's `Locks` in an engine starter, STA-3765).
    const listed = dependencyServices(ir);
    const buildable = (service: ClassRef): boolean =>
      (listed.get(`${packageOf(service.from)}#${service.name}`) ?? []).every(
        (dep) =>
          /^[#.]/.test(dep.class.from) ||
          packageOf(dep.class.from) === ir.package ||
          declares(packageOf(dep.class.from)),
      );
    for (const { packages, services, whenDeclared } of BOOT_SERVICES)
      if (packages.some(declares))
        for (const service of services)
          if (whenDeclared !== true || buildable(service))
            used.push({ module: ir.member, dep: { class: service } });
    // The cipher's key provider, which nothing injects either: its table comes from a declared package (tenancy's).
    if (encrypted) used.push({ module: ir.member, dep: { class: KEY_PROVIDER } });
  }
  // The follow-the-system ports a host binds even where no constructor injects them (STA-1535, STA-1536).
  const systemDefaults = new Map<string, string>();
  for (const { port, driver, config } of systemDriverDefaults(ir)) {
    systemDefaults.set(port.name, driver);
    used.push({ module: ir.member, dep: { class: port } });
    if (config !== undefined) used.push({ module: ir.member, dep: { class: config } });
  }
  const added = new Set<string>(hostedKeys);
  const packageServices = dependencyServices(ir);
  // The array iterator reads the live length, so the links pushed below are walked too.
  for (const { module, dep } of used) {
    // A class the container builds itself stays in `platform` only (STA-2553).
    if (CONTAINER_BUILT.has(`${packageOf(dep.class.from)}#${dep.class.name}`)) continue;
    for (const next of link(dep)) used.push({ module, dep: next });
    const factory = dep.of;
    const deps: readonly (ClassRef | TokenRef)[] | undefined =
      factory !== undefined
        ? Object.values(MODEL_TOKENS).find(
            (candidate) =>
              candidate.factory.name === factory.name && candidate.factory.from === factory.from,
          )?.deps
        : dep.named === undefined
          ? (platformDeps(dep.class) ??
            packageServices.get(`${packageOf(dep.class.from)}#${dep.class.name}`))
          : undefined;
    const key = `${factory?.name ?? ""}:${dep.class.from}#${dep.class.name}`;
    if (deps === undefined || added.has(key)) continue;
    added.add(key);
    const tokens = deps.map((target): TokenRef => ("class" in target ? target : { class: target }));
    bindingLines.push(
      `    { module: ${JSON.stringify(module)}, kind: "service", provide: ${token(dep)}, deps: ${list(tokens.map(token))} },`,
    );
    for (const next of tokens) used.push({ module, dep: next });
  }
  // The contributions' config rows, after the packages' own rows (a package manifest or a host override wins).
  for (const config of contributedConfigs) {
    const provide = ref(config.provide, "Base");
    const provided = (line: string): boolean => new RegExp(`provide: ${provide}[ ,]`).test(line);
    if (configKeys.has(config.key) || configLines.some(provided)) continue;
    configKeys.add(config.key);
    configLines.push(`    { key: ${JSON.stringify(config.key)}, provide: ${provide} },`);
  }

  const driverLines: string[] = [];
  const registry: string[] = [];
  const portRegistry: string[] = [];
  const authoredKeys = new Set(ir.authoredDriverKeys ?? []);
  for (const {
    port,
    key,
    candidates: listed,
    own: owned,
    selectedBy,
    configDefault,
  } of ports.values()) {
    // The member's own drivers are listed for every runtime of the engine wiring; the Workers wiring keeps only the
    // ones a Worker loads, and a port left with none stays out of it.
    const candidates = variant === "worker" ? listed.filter(loads) : listed;
    // What the engine wiring lists for the same port: the member's own drivers as they are, plus the package
    // candidates the Workers filter dropped (`link`); the same list as `candidates` on the engine.
    const engine = variant === "worker" ? [...listed, ...(dropped.get(key) ?? [])] : candidates;
    const lost = engine.filter(
      (candidate) =>
        isProduction(candidate) && !candidates.some((known) => known.name === candidate.name),
    );
    const named = (rows: readonly Candidate[]) =>
      rows.map((candidate) => ({ name: candidate.name, from: candidate.type.from }));
    if (candidates.length === 0) {
      // A port the engine binds through drivers a Worker cannot load would be left out of the Workers wiring.
      if (variant === "worker" && lost.length > 0)
        refusals?.push(
          workerDriverRefusal({ port: port.name, key, reason: "unbound", drivers: named(lost) }),
        );
      unbound.delete(key);
      continue;
    }
    unbound.delete(key);
    const selected = selectors.get(port.name);
    const select = selected?.selectedBy ?? selectedBy;
    // A package's own wiring is registered only by its own tests: a port gets its memory driver, else its one
    // testing-entry driver (ADR 0266: the module's tests pass on the memory driver and the fake), else the one driver it
    // marks `testDefault`. A selected port gets it too: the container takes it ahead of config, so the production value
    // there (`QueueOptions.driver` is `postgres`) does not put the queue's own tests on Postgres (STA-1299).
    const system = systemDefaults.get(port.name);
    // A producer's deliveries and a consumer's inbox claims are Postgres rows beside the outbox (STA-1910). A service's
    // tenancy step, where `pipelinePorts` reaches one, is the region guard over a real placement map, else the standing
    // check alone over a real standing source (STA-3545). A service's per-scope crons fan out over its tenants when it
    // declares tenancy, the package that owns the scheduling level: the scheduler's memory driver holds no scope, so
    // beside it the port would have two drivers and nothing to pick one, and the scheduler service (bound for the cron
    // endpoints and the Workers Cron Triggers, STA-3765) would fail every boot (STA-3671).
    const forced =
      (producer && key === "outbox.DeliveryDriver") || (inbox && key === "outbox.InboxDriver")
        ? "postgres"
        : ir.layout === "service" && key === "actions.TenancyCheck"
          ? placed
            ? "region_guard"
            : "tenant_standing_check"
          : ir.layout === "service" && key === "scheduler.CronScopes"
            ? "tenancy"
            : undefined;
    /** The default the wiring prints for `rows`, the same rule for the engine's list and the Worker's. */
    const fallbackOf = (rows: readonly Candidate[]): string | undefined => {
      const testing = rows.filter((candidate) => !isProduction(candidate));
      return forced !== undefined && rows.some((candidate) => candidate.name === forced)
        ? forced
        : // A follow-the-system default yields to a config field that selects the port's driver: the container
          // takes a default ahead of config, so it would hide the field (`ServiceTokensConfig.driver`, STA-3567).
          system !== undefined &&
            select === undefined &&
            rows.some((candidate) => candidate.name === system)
          ? system
          : ir.layout !== "package" || rows.length < 2
            ? undefined
            : rows.some((candidate) => candidate.name === "memory")
              ? "memory"
              : testing.length === 1
                ? testing[0]?.name
                : rows.filter((candidate) => candidate.testDefault === true).length === 1
                  ? rows.find((candidate) => candidate.testDefault === true)?.name
                  : undefined;
    };
    const fallback = fallbackOf(candidates);
    if (variant === "worker" && lost.length > 0) {
      // The driver the container takes without config: the default, else the only candidate when nothing selects.
      const pickOf = (
        rows: readonly Candidate[],
        printed: string | undefined,
      ): string | undefined =>
        printed ?? (select === undefined && rows.length === 1 ? rows[0]?.name : undefined);
      const enginePick = pickOf(engine, fallbackOf(engine));
      const workerPick = pickOf(candidates, fallback);
      const pickedLost = lost.find((candidate) => candidate.name === enginePick);
      // The driver Runway's config of a Workers environment selects (`locking.driver: valkey`), when a Worker drops it:
      // the container would refuse it only at the first resolve, on Cloudflare.
      const reference =
        select?.startsWith("config:") === true ? select.slice("config:".length) : undefined;
      const values = reference === undefined ? [] : workerConfigValues(ir, reference);
      const configured = new Set(
        values.filter((value): value is string => typeof value === "string"),
      );
      const configuredLost = lost.filter((candidate) => configured.has(candidate.name));
      // The config class's own default, where a Workers environment leaves the field unset: the container takes it
      // at the first resolve and finds no such candidate on Workers, so every request fails at boot
      // (`PrivacyConfig.store` was `repository`, STA-3791). Each environment is read on its own, so the refusal names
      // the ones that fall back to the default. The package's default counts only for the package's own selector,
      // never for one the member's config puts in its place. A port of `WORKER_PORT_GAPS` with a `workers` driver is
      // left to `workerOnlyDriverRefusals` below, which already refuses its unset environments (`unset`).
      const workers = ir.workers;
      const unsetIn =
        workers === undefined || reference === undefined || workerOnly(port.name)
          ? []
          : workers.environments.filter(
              (environment) =>
                workerConfigValues(
                  { ...ir, workers: { ...workers, environments: [environment] } },
                  reference,
                ).length === 0,
            );
      const defaulted =
        select !== undefined && unsetIn.length > 0
          ? configDefaultOf(select, select === selectedBy ? configDefault : undefined)
          : undefined;
      const defaultLost = lost.find((candidate) => candidate.name === defaulted);
      if (configuredLost.length > 0)
        refusals?.push(
          workerDriverRefusal({
            port: port.name,
            key,
            reason: "configured",
            drivers: named(configuredLost),
          }),
        );
      else if (pickedLost !== undefined)
        refusals?.push(
          workerDriverRefusal({
            port: port.name,
            key,
            reason: fallbackOf(engine) === undefined ? "only" : "default",
            drivers: named([pickedLost]),
            instead: workerPick,
          }),
        );
      else if (defaultLost !== undefined)
        refusals?.push(
          workerDriverRefusal({
            port: port.name,
            key,
            reason: "configDefault",
            drivers: named([defaultLost]),
            unset: { field: reference ?? key, environments: unsetIn },
            loadable: candidates
              .filter((candidate) => isProduction(candidate))
              .map((candidate) => candidate.name),
          }),
        );
      else if (enginePick === undefined && select === undefined && workerPick !== undefined)
        refusals?.push(
          workerDriverRefusal({
            port: port.name,
            key,
            reason: "narrowed",
            drivers: named(lost),
            instead: workerPick,
          }),
        );
    }
    // A port that runs on Workers on one named driver only (WORKER_PORT_GAPS, `workers`): every Workers environment
    // selects it, and the secret it reads is in the Secrets Store (STA-3671).
    if (variant === "worker")
      refusals?.push(...workerOnlyDriverRefusals(ir, port.name, key, select, named(lost)));
    const deps = candidates
      .filter((candidate) => candidate.deps.length > 0)
      .map((candidate) => `${JSON.stringify(candidate.name)}: ${list(candidate.deps.map(token))}`);
    driverLines.push(
      "    {",
      `      port: ${ref(port)},`,
      `      key: ${JSON.stringify(key)},`,
      ...(select !== undefined ? [`      selectedBy: ${JSON.stringify(select)},`] : []),
      ...(selected?.named !== undefined ? [`      named: ${JSON.stringify(selected.named)},`] : []),
      ...(fallback !== undefined ? [`      default: ${JSON.stringify(fallback)},`] : []),
      "      candidates: {",
      ...candidates.map(
        (candidate) =>
          `        ${codeString(candidate.name)}: () => import(${codeString(candidate.type.from)}).then((m) => m.${candidate.type.name}),`,
      ),
      "      },",
      ...(deps.length > 0 ? [`      deps: { ${deps.join(", ")} },`] : []),
      "    },",
    );
    // A package's own port names are its `DriverRegistry` augmentation; the member augments only its own drivers, and
    // never a key an authored augmentation in its program already declares: the stand-in names every driver of the
    // port, and a second declaration with other names is TS2717 (STA-1605).
    // oxlint-disable-next-line unicorn/no-array-sort -- sorts an array built here, which nothing else holds; toSorted is ES2023 and the base lib is ES2022
    const driverNames = [...new Set(owned)].sort();
    if (driverNames.length > 0) {
      if (!authoredKeys.has(key))
        registry.push(
          `    ${JSON.stringify(key)}: ${driverNames.map((name) => JSON.stringify(name)).join(" | ")};`,
        );
      portRegistry.push(`    ${JSON.stringify(key)}: typeof ${ref(port)};`);
    }
  }

  // The package ports a binding reaches that no driver row above lists: the Worker loads none of their production
  // drivers, so the Workers wiring would leave them unbound.
  if (variant === "worker")
    for (const [key, { port, lost }] of unbound)
      refusals?.push(
        workerDriverRefusal({
          port: port.name,
          key,
          reason: "unbound",
          drivers: lost.map((candidate) => ({ name: candidate.name, from: candidate.type.from })),
        }),
      );

  // Replacements and partners.
  const replaceLines: string[] = [];
  const partnerLines: string[] = [];
  for (const declared of ir.classes) {
    for (const facet of declared.facets.filter((candidate) => candidate.name === "Replaces"))
      if (isClassValue(facet.options))
        replaceLines.push(
          // the override is built from this row, so it carries the constructor tokens a binding row would (STA-2569)
          `    { provide: ${ref({ name: facet.options.$class, from: facet.options.from })}, override: ${ref(own(declared))}, deps: ${list(depsOf(declared).map(token))} },`,
        );
    const partner = declared.partner;
    // A factory's pair belongs to the test setup and the seed entry (see Purpose), never to a runtime wiring.
    if (partner === undefined || declared.kind === "driver" || declared.kind === "factory")
      continue;
    const owner = ir.classes.find(
      (candidate) => candidate.name === partner.name && candidate.kind === "model",
    );
    const named = owner !== undefined ? modelKey(owner.module, owner.name) : partner.name;
    partnerLines.push(
      `    { class: ${ref(own(declared))}, partner: ${JSON.stringify(named)}${partner.slot !== undefined ? `, slot: ${JSON.stringify(partner.slot)}` : ""} },`,
    );
  }

  lines.push(
    ...(portRegistry.length > 0
      ? [
          "/** The driver names gen found for each port, keyed by port key; `DriverName<Port>` reads them. */",
          'declare module "@stackra/container" {',
          ...(registry.length > 0 ? ["  interface DriverRegistry {", ...registry, "  }"] : []),
          "  /** The port class of each key above; `DriverName<Port>` finds its names by the class. */",
          "  interface PortRegistry {",
          ...portRegistry,
          "  }",
          "}",
          "",
        ]
      : []),
    "/** The container wiring of this member. */",
    "export const wiring = {",
    `  member: ${JSON.stringify(ir.member)},`,
    `  package: ${JSON.stringify(ir.package)},`,
    ...(rootName !== undefined ? [`  root: ${rootName},`] : []),
    "  modules: {",
    ...moduleLines,
    "  },",
    `  platform: ${list(platform)},`,
    "  bindings: [",
    ...bindingLines,
    "  ],",
    "  config: [",
    ...configLines,
    "  ],",
    "  drivers: [",
    ...driverLines,
    "  ],",
    "  replaces: [",
    ...replaceLines,
    "  ],",
    "  partners: [",
    ...partnerLines,
    "  ],",
    "} satisfies Wiring;",
  );
  // A web-and-native app's native entry takes the drivers of iOS and Android for its follow-the-system ports.
  if (variant === "engine" && clientRuntimes(ir).length > 1) {
    const natives = systemDriverDefaults(ir, "native").flatMap(({ port, driver }) => {
      const table = [...ports.values()].find((entry) => entry.port.name === port.name);
      return table?.candidates.some((candidate) => candidate.name === driver) === true
        ? [`  ${JSON.stringify(table.key)}: ${JSON.stringify(driver)},`]
        : [];
    });
    use("@stackra/container", "WiringDriver", true);
    lines.push(
      "",
      "/** The follow-the-system drivers of iOS and Android, by port key, where the shared wiring takes memory. */",
      "const NATIVE_DEFAULTS: Readonly<Record<string, string>> = {",
      ...natives,
      "};",
      "",
      "/** The wiring of the native entry: `wiring` with the native drivers as the follow-the-system defaults. */",
      "export const nativeWiring = {",
      "  ...wiring,",
      "  drivers: wiring.drivers.map((table: WiringDriver) => {",
      '    const picked = NATIVE_DEFAULTS[table.key ?? ""];',
      "    return picked === undefined ? table : { ...table, default: picked };",
      "  }),",
      "} satisfies Wiring;",
    );
  }

  const wiringName = variant === "worker" ? "Workers container wiring" : "container wiring";
  const header = generatedHeader({
    from: "the kind classes under src/, their constructor parameter types and src/config/*.config.ts",
    purpose:
      `the ${wiringName} of ${ir.package}: the module graph, the platform ` +
      "classes it injects, every binding with its kind, module, lifetime and constructor tokens, the config classes, " +
      "the drivers per port with lazy candidates, the replacements and the partners.",
    boundary:
      "derived at build time from each file's path, base class and constructor parameter types; no reflect-metadata " +
      "and no string token. A class is its own token; a class without `@Lifetime` is a singleton." +
      (variant === "worker"
        ? " Only the candidates a Worker loads are listed (ADR 0542 decision 5): no client, server or Node-only entry."
        : ""),
    runtime: variant === "worker" ? "worker" : "isomorphic",
  });
  return [header, ...importLines(imports), "", ...lines].join("\n") + "\n";
}

/** Whether `from` is a client-only entry of a package (`@stackra/identity/native`, `/desktop`, `/react`). */
function isClientEntry(from: string): boolean {
  return /\/(?:react|native|desktop)(?:\/|$)/.test(from);
}

/** Whether `from` is a server-only entry of a package (`@stackra/app/server`, `@stackra/config/node`, `/worker`). */
function isServerEntry(from: string): boolean {
  return /\/(?:server|node|worker)(?:\/|$)/.test(from);
}

/** Whether `from` is a package's Workers entry (`@stackra/database/worker`), which imports `cloudflare:workers`. */
function isWorkerEntry(from: string): boolean {
  return /\/worker(?:\/|$)/.test(from);
}

/**
 * Whether a runtime of `ir` can load a driver from `from` in its engine wiring: a worker loads no client entry; a
 * service loads no client entry and no `/worker` entry either, because Node runs its engine wiring and a Workers entry
 * imports `cloudflare:workers` (its typecheck failed with TS2307 on database, cache and queue, STA-2877); the Workers
 * variant decides those with `isWorkerLoadable` instead. An app loads no server entry, a `/native` one only with an
 * iOS or Android target and a `/desktop` one only with the desktop target (an app that names no target keeps both); a
 * package's own wiring, which only its tests register and Node runs, loads every one but a declared package's
 * `/worker` entry: the library preset typechecks `.stackra/gen`, where that import failed with TS2307 on
 * `cloudflare:workers` (panel over database and filesystem, STA-1605).
 */
function isLoadable(ir: MemberIR, from: string): boolean {
  if (ir.layout === "service") return !isClientEntry(from) && !isWorkerEntry(from);
  if (ir.layout === "worker") return !isClientEntry(from);
  if (ir.layout !== "app") return !isWorkerEntry(from);
  if (isServerEntry(from)) return false;
  const targets = ir.targets ?? [];
  if (targets.length === 0) return true;
  if (/\/native(?:\/|$)/.test(from)) return clientRuntimes(ir).includes("native");
  if (/\/desktop(?:\/|$)/.test(from)) return targets.includes("desktop");
  return true;
}

/** Whether a member's own import path (`#native/drivers/x.driver`) or a package entry is a client one. */
function isClientPath(from: string): boolean {
  return /^#(?:react|native|desktop)\//.test(from) || isClientEntry(from);
}
