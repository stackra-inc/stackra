/**
 * Stackra file contract:
 * Purpose: `discoverMember`, gen's discovery: opens the member's program behind the host seam, reads every kind
 *          class, shape, enum, shell slot, slot fill and file export of its own sources (sorted by path; a subclassed
 *          connection paired with its same-stem integration by `pairSubclassConnections`), its dependency package names and the
 *          committed manifests of those that ship one, the committed manifests of the services it injects a client
 *          of or listens to an event of (for a member with a relay, every publishing sibling service's; and which of those exist beside it in the workspace), the services any of its files imports a client from, its lang catalogues
 *          (`assets/lang/<locale>/*.json`), those its declared `@stackra/*` packages ship and those of the services it consumes through a client (STA-1363), the `I18n` keys its files use, the anchors its components declare and refer to (`readAnchors`, STA-1631), its modules and its authored root module, and fills each `DriverName<Port>` field with the driver names
 *          found for that port, the writes that skip the unit of work (`readNativeWrites`, stackra-262) and the
 *          `t.searchable` literals and tenant columns of its migrations (`readSearchableColumns`, data-layer gap se10;
 *          `readMigrationTables`) and an app's static
 *          `defineApp` data and icon sets (`readAppDefinition`), and a service's runway `events` blocks
 *          (`readRunwayEvents`, ADR 0511 d16 and d17), `config` values per environment (`readRunwayConfig`, ADR
 *          0296, STA-2798), `queues` blocks (`readRunwayQueues`, STA-2050) and its Workers target
 *          (`readWorkerTarget`, ADR 0542): the `MemberIR` every gen output is a
 *          pure function of.
 * Boundary: reads the member; writes nothing. Refusals are collected into `errors`, never thrown; only an unreadable
 *           package.json, tsconfig, dependency manifest or catalogue throws. The program is always closed.
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 10, 20, 25 and 26); ADR 0305 (rules 15, 16 and 42); ADR 0090 as amended
 *                     (discovery from the member's folders); ADR 0260 (decisions 3 and 4: clients and events from the
 *                     producer's manifest); STA-1293 (client imports and lang
 *                     catalogues); STA-1298 (package catalogues and key references); ADR 0438 (slots and fills);
 *                     STA-1363 (consumed services' catalogues); ADR 0490 (anchors, STA-1631).
 */
import { existsSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { kebabCase } from "@stackra/support";

import { CLIENTS_SPECIFIER } from "#core/constants/clients-specifier.constant";
import { GEN_REACHED_PORTS } from "#core/constants/gen-reached-ports.constant";
import { driverName } from "#core/functions/driver-name.function";
import { portMember } from "#core/functions/port-member.function";
import { folderKey } from "#core/functions/folder-key.function";
import { isModuleFolder } from "#core/functions/is-module-folder.function";
import { pairSubclassConnections } from "#core/functions/pair-subclass-connections.function";
import type { DeclaredClass } from "#core/types/declared-class.type";
import type { DeprecatedTraitIR } from "#core/types/deprecated-trait-ir.type";
import type { EnumIR } from "#core/types/enum-ir.type";
import type { FileExports } from "#core/types/file-exports.type";
import type { MemberIR } from "#core/types/member-ir.type";
import type { ShapeIR } from "#core/types/shape-ir.type";
import type { SlotFillIR } from "#core/types/slot-fill-ir.type";
import type { SlotIR } from "#core/types/slot-ir.type";
import type { TypeDesc } from "#core/types/type-desc.type";
import { createSourceReader } from "#node/functions/create-source-reader.function";
import { openHost } from "#node/functions/open-host.function";
import { contractsOnlyManifest } from "#core/functions/contracts-only-manifest.function";
import { readDependencyManifests } from "#node/functions/read-dependency-manifests.function";
import { readTransitiveDependencies } from "#node/functions/read-transitive-dependencies.function";
import { readMemberFacts } from "#node/functions/read-member-facts.function";
import { readAnchors } from "#node/functions/read-anchors.function";
import { readAppDefinition } from "#node/functions/read-app-definition.function";
import { readCatalogues } from "#node/functions/read-catalogues.function";
import { readI18nReferences } from "#node/functions/read-i18n-references.function";
import { readNativeWrites } from "#node/functions/read-native-writes.function";
import { readMigrationTables } from "#node/functions/read-migration-tables.function";
import { readSearchableColumns } from "#node/functions/read-searchable-columns.function";
import { readPackageCatalogues } from "#node/functions/read-package-catalogues.function";
import { readPublisherManifests } from "#node/functions/read-publisher-manifests.function";
import { readRunwayConfig } from "#node/functions/read-runway-config.function";
import { readRunwayEvents } from "#node/functions/read-runway-events.function";
import { readRunwayQueues } from "#node/functions/read-runway-queues.function";
import { readWorkerTarget } from "#node/functions/read-worker-target.function";
import { readServiceCatalogues } from "#node/functions/read-service-catalogues.function";
import { readServiceManifests } from "#node/functions/read-service-manifests.function";

/** A type with every `DriverName<Port>` filled from `names`. */
function withDrivers(type: TypeDesc, names: ReadonlyMap<string, readonly string[]>): TypeDesc {
  switch (type.kind) {
    case "driver_name": {
      return { ...type, values: [...(names.get(type.port) ?? [])] };
    }
    case "array": {
      return { ...type, element: withDrivers(type.element, names) };
    }
    case "record": {
      return { ...type, value: withDrivers(type.value, names) };
    }
    default: {
      return type;
    }
  }
}

/** The ports of every `DriverName<Port>` in a type. */
function driverPortsOf(type: TypeDesc): readonly string[] {
  switch (type.kind) {
    case "driver_name": {
      return [type.port];
    }
    case "array": {
      return driverPortsOf(type.element);
    }
    case "record": {
      return driverPortsOf(type.value);
    }
    default: {
      return [];
    }
  }
}

/** The root module path of a layout, relative to `src/`. */
function rootModulePath(layout: MemberIR["layout"], member: string): string {
  const stem = member.replaceAll("_", "-");
  return layout === "package" ? `src/node/${stem}.module.ts` : `src/${stem}.module.ts`;
}

/**
 * What gen reads from the member at `root`.
 *
 * @param root - the member root.
 * @param options - `backend` picks the host (`tsgo` by default); `includeTests` also reads `__tests__` files.
 * @throws Error when package.json, tsconfig.json or a dependency manifest cannot be read.
 * @example
 * const ir = await discoverMember("packages/commerce/loyalty-kit");
 * ir.classes.filter((declared) => declared.kind === "action").length;
 */
export async function discoverMember(
  root: string,
  options: { readonly backend?: "tsgo" | "ts6"; readonly includeTests?: boolean } = {},
): Promise<MemberIR> {
  const facts = readMemberFacts(root);
  const host = await openHost(join(facts.root, "tsconfig.json"), options.backend);
  try {
    const reader = createSourceReader(
      host,
      facts,
      options.includeTests === true ? { includeTests: true } : {},
    );
    const read: DeclaredClass[] = [];
    const shapes: ShapeIR[] = [];
    const enums: EnumIR[] = [];
    const files: FileExports[] = [];
    const slots: SlotIR[] = [];
    const fills: SlotFillIR[] = [];
    const deprecatedTraits: DeprecatedTraitIR[] = [];
    for (const file of reader.sources) {
      read.push(...reader.classes(file));
      slots.push(...reader.slots(file));
      fills.push(...reader.fills(file));
      shapes.push(...reader.shapes(file));
      enums.push(...reader.enums(file));
      deprecatedTraits.push(...reader.deprecatedTraits(file));
      files.push(reader.exports(file));
    }
    // A subclassed connection takes its same-stem integration, else its base's, once every class is read.
    const paired = pairSubclassConnections(read);
    const classes = [...paired.classes];
    // A dependency imported only through `<package>/contracts` is hosted contracts-only (STA-2567): it leaves the
    // declared packages, so nothing of it (models, migrations, wiring) is hosted, and its events are carried. A
    // package one of whose driver ports the member injects or names in a `DriverName<Port>` field stays hosted, or no
    // driver of it would bind the port or fill the field; so does one driving a port gen binds without injection.
    const importedBy = reader.packageImports();
    const ports = new Set([
      ...classes.flatMap((declared) => declared.deps.map((dep) => dep.class.name)),
      ...shapes.flatMap((shape) => shape.fields.flatMap((field) => driverPortsOf(field.type))),
      // the ports gen binds without injection in a service or an app (STA-2584)
      ...(facts.layout === "package" ? [] : GEN_REACHED_PORTS),
    ]);
    const contractsImported = facts.dependencies.filter((name) => {
      const specifiers = importedBy.get(name);
      return (
        specifiers !== undefined &&
        specifiers.size > 0 &&
        [...specifiers].every((from) => from === `${name}/contracts`)
      );
    });
    const portHosts = new Set(
      readDependencyManifests(facts.root, contractsImported)
        .filter((dependency) =>
          (dependency.manifest.drivers ?? []).some((driver) => ports.has(driver.port)),
        )
        .map((dependency) => dependency.package),
    );
    const contractsOnly = new Set(contractsImported.filter((name) => !portHosts.has(name)));
    const contractsDependencies = readDependencyManifests(facts.root, [...contractsOnly]).map(
      (dependency) => ({
        package: dependency.package,
        manifest: contractsOnlyManifest(dependency.manifest),
      }),
    );
    const declaredPackages = facts.dependencies.filter((name) => !contractsOnly.has(name));
    const runtimeDeclared = (facts.runtimeDependencies ?? []).filter(
      (name) => !contractsOnly.has(name),
    );
    const dependencies = readDependencyManifests(facts.root, declaredPackages);
    // The undeclared packages those wire from, so a refusal names the whole missing set at once.
    const transitive = readTransitiveDependencies(facts.root, dependencies, facts.dependencies);
    // A service is consumed by an injected client, by a listener of one of its events, or by any file importing it.
    const clientImports = reader.clientImports();
    const authoredDriverKeys = reader.driverRegistryKeys();
    const consumed = [
      ...classes.flatMap((declared) =>
        [...declared.deps.map((dep) => dep.class.from), declared.handle?.event?.from ?? ""]
          .filter((from) => from.startsWith(CLIENTS_SPECIFIER))
          .map((from) => from.slice(CLIENTS_SPECIFIER.length)),
      ),
      ...clientImports.map((imported) => imported.service),
    ];
    const catalogues = readCatalogues(facts.root);
    // The lang its runtime packages ship, found like their manifests, and the keys its files use (STA-1298). A
    // devDependency's lang never reaches the runtime, so it is neither merged nor a clash (STA-1309).
    const shippedCatalogues = readPackageCatalogues(facts.root, runtimeDeclared);
    const i18nReferences = readI18nReferences(facts.root);
    // The anchors its components declare, which an app's client tools point at (ADR 0490).
    const { anchors, references: anchorReferences } = readAnchors(facts.root);
    // Writes that skip the unit of work, refused on an encrypted model (stackra-262).
    const nativeWrites = readNativeWrites(facts.root);
    // The search columns each migration declares, refused when a facet drifts from them (data-layer gap se10).
    const searchableColumns = readSearchableColumns(facts.root, facts.layout, facts.member);
    // The tables each migration gives the tenant column, refused when an owned model's never gets it (ADR 0239 d1).
    const migrationTables = readMigrationTables(facts.root, facts.layout, facts.member);
    // A relay service hears every integration topic of the product (ADR 0260 decision 4).
    const publishers =
      facts.layout === "service" && classes.some((declared) => declared.handle?.relay === true)
        ? readPublisherManifests(facts.root)
        : [];
    const services = readServiceManifests(facts.root, consumed, facts.dependencies);
    // A producer's cross-app relay: the `events` block of each runway environment (ADR 0511 d16, d17).
    const eventsRelay = facts.layout === "service" ? readRunwayEvents(facts.root) : undefined;
    // Runway's config values of each environment, which the runtime entries hand bootApp (ADR 0296, STA-2798).
    const runwayConfig = facts.layout === "service" ? readRunwayConfig(facts.root) : undefined;
    // The settings of each queue in each runway environment, for the queues' Encore subscriptions (STA-2050).
    const queueSettings = facts.layout === "service" ? readRunwayQueues(facts.root) : undefined;
    // The Workers target, for a service an environment sends to `cloudflare-workers` (ADR 0542 decision 2).
    const workers =
      facts.layout === "service"
        ? readWorkerTarget(facts.root, facts.member, runwayConfig)
        : undefined;
    // The lang of each service it consumes through a client, after its packages' (STA-1363).
    const packageCatalogues = [
      ...shippedCatalogues,
      ...readServiceCatalogues(facts.root, services),
    ];
    // Consumed services with a folder beside the member: the manifest pass waits for these instead of refusing them.
    const workspaceServices = [...new Set(consumed)]
      .filter((service) =>
        [dirname(facts.root), join(dirname(dirname(facts.root)), "services")].some((parent) =>
          [service, kebabCase(service)].some((folder) =>
            existsSync(join(parent, folder, "package.json")),
          ),
        ),
      )
      // oxlint-disable-next-line unicorn/no-array-sort -- sorts an array built here, which nothing else holds; toSorted is ES2023 and the base lib is ES2022
      .sort();

    // Driver names per port class: this member's drivers, then each dependency's.
    const names = new Map<string, Set<string>>();
    const add = (port: string, name: string): void => {
      names.set(port, (names.get(port) ?? new Set()).add(name));
    };
    for (const declared of classes)
      if (declared.kind === "driver" && declared.partner !== undefined)
        add(
          declared.partner.name,
          driverName(
            declared.file,
            declared.partner.name,
            portMember(facts.member, dependencies, declared.partner.from),
          ),
        );
    for (const { manifest } of dependencies)
      for (const driver of manifest.drivers ?? [])
        for (const candidate of Array.isArray(driver["candidates"]) ? driver["candidates"] : [])
          add(driver.port, String(candidate));
    // oxlint-disable-next-line unicorn/no-array-sort -- sorts an array built here, which nothing else holds; toSorted is ES2023 and the base lib is ES2022
    const sorted = new Map([...names].map(([port, set]) => [port, [...set].sort()]));
    const filled = shapes.map((shape) => ({
      ...shape,
      fields: shape.fields.map((field) => ({ ...field, type: withDrivers(field.type, sorted) })),
    }));

    const modulesFolder = join(facts.root, "src", "modules");
    const folders =
      facts.layout === "service" && existsSync(modulesFolder)
        ? readdirSync(modulesFolder, { withFileTypes: true })
            .filter((entry) => entry.isDirectory() && isModuleFolder(entry.name))
            .map((entry) => folderKey(entry.name))
            // oxlint-disable-next-line unicorn/no-array-sort -- sorts an array built here, which nothing else holds; toSorted is ES2023 and the base lib is ES2022
            .sort()
        : [];
    const used = new Set([
      ...classes.map((declared) => declared.module),
      ...filled.map((shape) => shape.module),
    ]);
    const modules = [
      ...(folders.length === 0 || used.has(facts.member) ? [facts.member] : []),
      ...folders.filter((key) => key !== facts.member),
    ];

    // An app's static `defineApp` data and its brand-kit icon sets, for the Expo config (ADR 0295 decision 5).
    const appDefinition = readAppDefinition(facts.root);
    const authored = classes.find(
      (declared) =>
        declared.kind === "module" && declared.file === rootModulePath(facts.layout, facts.member),
    );
    return {
      member: facts.member,
      package: facts.package,
      version: facts.version,
      layout: facts.layout,
      ...(facts.kind !== undefined ? { kind: facts.kind } : {}),
      ...(facts.area !== undefined ? { area: facts.area } : {}),
      ...(facts.targets !== undefined ? { targets: facts.targets } : {}),
      ...(facts.encoreEndpoints !== undefined ? { encoreEndpoints: facts.encoreEndpoints } : {}),
      ...(facts.encore !== undefined ? { encore: facts.encore } : {}),
      ...(facts.encoreNotInline !== undefined ? { encoreNotInline: facts.encoreNotInline } : {}),
      ...(facts.serviceDefinitionNotStatic !== undefined
        ? { serviceDefinitionNotStatic: facts.serviceDefinitionNotStatic }
        : {}),
      ...(appDefinition.app !== undefined ? { app: appDefinition.app } : {}),
      // A v2 service keeps its authored entry until STA-344 converts it (`isV2Service` in repo-checks).
      ...(facts.layout === "service" && existsSync(join(facts.root, "src/main.ts"))
        ? { authoredMain: true as const }
        : {}),
      ...(authored !== undefined
        ? { rootModule: { name: authored.name, from: authored.importPath } }
        : {}),
      modules,
      // oxlint-disable-next-line unicorn/no-array-sort -- sorts an array built here, which nothing else holds; toSorted is ES2023 and the base lib is ES2022
      classes: classes.sort((left, right) =>
        left.file === right.file
          ? left.name.localeCompare(right.name)
          : left.file < right.file
            ? -1
            : 1,
      ),
      shapes: filled,
      enums,
      files,
      ...(deprecatedTraits.length > 0 ? { deprecatedTraits } : {}),
      ...(slots.length > 0 ? { slots } : {}),
      ...(fills.length > 0 ? { fills } : {}),
      packages: declaredPackages,
      runtimePackages: runtimeDeclared,
      dependencies,
      ...(contractsDependencies.length > 0 ? { contractsDependencies } : {}),
      ...(transitive.length > 0
        ? {
            transitiveDependencies: {
              specifier: facts.stackraSpecifier ?? "catalog:stackra",
              packages: transitive,
            },
          }
        : {}),
      ...(services.length > 0 ? { services } : {}),
      ...(eventsRelay !== undefined ? { eventsRelay } : {}),
      ...(runwayConfig !== undefined ? { runwayConfig } : {}),
      ...(queueSettings !== undefined ? { queueSettings } : {}),
      ...(workers !== undefined ? { workers } : {}),
      ...(publishers.length > 0 ? { publishers } : {}),
      ...(workspaceServices.length > 0 ? { workspaceServices } : {}),
      ...(clientImports.length > 0 ? { clientImports } : {}),
      ...(authoredDriverKeys.length > 0 ? { authoredDriverKeys } : {}),
      ...(catalogues !== undefined ? { catalogues } : {}),
      ...(packageCatalogues.length > 0 ? { packageCatalogues } : {}),
      ...(i18nReferences.length > 0 ? { i18nReferences } : {}),
      ...(anchors.length > 0 ? { anchors } : {}),
      ...(anchorReferences.length > 0 ? { anchorReferences } : {}),
      ...(nativeWrites.length > 0 ? { nativeWrites } : {}),
      ...(searchableColumns.length > 0 ? { searchableColumns } : {}),
      ...(migrationTables.length > 0 ? { migrationTables } : {}),
      errors: [...reader.errors, ...paired.errors, ...appDefinition.errors],
    };
  } finally {
    host.close();
  }
}
