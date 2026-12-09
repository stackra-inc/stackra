/**
 * Stackra file contract:
 * Purpose: unit tests of `systemDriverDefaults` and of the wiring it feeds: an Expo-only app takes
 *          `accessibility_info`, `expo` and its own `SystemPermissions` driver (else `memory`); a web app, a mixed app
 *          and a service take `memory`; the phone ports take `expo` with their config classes; a mixed app's native
 *          rows are the native drivers; a package and a host that does not declare the port's package take none; and
 *          `emitWiring` lists the port's table with that `default` and its config row although no constructor injects
 *          it, and a `nativeWiring` for a mixed app; a service that declares iam and scope binds `AccessControl` to `iam`
 *          over the `store` source, and one that declares neither, or only one of them, binds and writes
 *          none (STA-2810); the same service binds `GrantedScopes` to `iam` and `ScopeResolver` to `chain`, and
 *          nothing else does (STA-3274); a service that declares app and identity binds `ServicePrincipals` to the
 *          configured list (`config`), and nothing else does (STA-3565).
 * Boundary: test only; asserts on the returned rows and the generated source text.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0263; ADR 0266; STA-1535; STA-1536.
 */
import { describe, expect, it } from "@stackra/testing";

import { emitWiring } from "#core/functions/emit-wiring.function";
import { systemDriverDefaults } from "#core/functions/system-driver-defaults.function";
import type { DeclaredClass } from "#core/types/declared-class.type";
import type { MemberIR } from "#core/types/member-ir.type";
import { COMMERCE_IR } from "#core/__tests__/fixtures/commerce-ir.fixture";
import { LOYALTY_KIT_IR } from "#core/__tests__/fixtures/loyalty-kit-ir.fixture";
import { WEB_APP_IR } from "#core/__tests__/fixtures/web-app-ir.fixture";

const DECLARED = ["@stackra/theming", "@stackra/platform"];

/** The app's own `SystemPermissions` driver, a subclass of the abstract Expo one. */
const APP_PERMISSIONS: DeclaredClass = {
  name: "AppSystemPermissionsDriver",
  kind: "driver",
  module: "web",
  file: "src/drivers/app-system-permissions.driver.ts",
  importPath: "#drivers/app-system-permissions.driver",
  options: {},
  partner: { name: "SystemPermissions", kind: "port", from: "@stackra/platform/contracts" },
  deps: [],
  facets: [],
  methods: [],
  refusals: [],
  statics: {},
  traits: [],
};

/** The pairs of port and driver name of `ir`. */
const pairs = (ir: MemberIR): string[][] =>
  systemDriverDefaults(ir).map(({ port, driver }) => [port.name, driver]);

/** The port names a service that declares `packages` binds. */
const names = (packages: string[]): string[] =>
  systemDriverDefaults({ ...COMMERCE_IR, packages }).map(({ port }) => port.name);

describe("systemDriverDefaults", () => {
  it("gives an Expo-only app the native drivers and memory permissions without its own driver", () => {
    const ir: MemberIR = { ...WEB_APP_IR, targets: ["ios", "android"], packages: DECLARED };
    expect(pairs(ir)).toEqual([
      ["SystemAccessibility", "accessibility_info"],
      ["SystemSettings", "expo"],
      ["SystemPermissions", "memory"],
      ["AppLock", "expo"],
      ["LiveActivities", "expo"],
      ["AppIcon", "expo"],
    ]);
  });

  it("gives an Expo-only app the phone ports' Expo drivers with their config classes", () => {
    const ir: MemberIR = {
      ...WEB_APP_IR,
      targets: ["ios"],
      packages: [
        ...DECLARED,
        "@stackra/identity",
        "@stackra/native-spotlight",
        "@stackra/native-share",
      ],
    };
    const rows = systemDriverDefaults(ir).map(({ port, driver, config }) => [
      port.name,
      driver,
      config?.name,
    ]);
    for (const row of [
      ["AppLock", "expo", "AppLockConfig"],
      ["Passkeys", "expo", undefined],
      ["LiveActivities", "expo", "LiveActivityConfig"],
      ["DeviceSearchIndex", "expo", "SpotlightConfig"],
      ["IncomingShare", "expo", "NativeShareConfig"],
      ["AppIcon", "expo", "AppIconConfig"],
    ])
      expect(rows).toContainEqual(row);
    expect(systemDriverDefaults(ir).find(({ port }) => port.name === "Passkeys")?.port.from).toBe(
      "@stackra/identity/contracts",
    );
  });

  it("gives a mixed app's native entry the native drivers and its browser entry memory", () => {
    const ir: MemberIR = { ...WEB_APP_IR, targets: ["web", "ios"], packages: DECLARED };
    expect(pairs(ir)).toContainEqual(["AppLock", "memory"]);
    expect(
      systemDriverDefaults(ir, "native").map(({ port, driver }) => [port.name, driver]),
    ).toContainEqual(["AppLock", "expo"]);
    expect(new Set(systemDriverDefaults(ir, "browser").map(({ driver }) => driver))).toEqual(
      new Set(["memory"]),
    );
    // A web-only app has no native runtime, so asking for its native rows still gives memory.
    expect(
      new Set(
        systemDriverDefaults({ ...ir, targets: ["web"] }, "native").map(({ driver }) => driver),
      ),
    ).toEqual(new Set(["memory"]));
  });

  it("gives an Expo-only app its own SystemPermissions driver", () => {
    const ir: MemberIR = {
      ...WEB_APP_IR,
      targets: ["ios"],
      packages: DECLARED,
      classes: [...WEB_APP_IR.classes, APP_PERMISSIONS],
    };
    expect(pairs(ir)).toContainEqual(["SystemPermissions", "app"]);
  });

  it("gives a web app, a mixed app and a service memory everywhere", () => {
    for (const ir of [
      { ...WEB_APP_IR, targets: ["web"], packages: DECLARED },
      { ...WEB_APP_IR, targets: ["web", "ios"], packages: DECLARED },
      { ...COMMERCE_IR, packages: DECLARED },
    ])
      expect(new Set(systemDriverDefaults(ir).map(({ driver }) => driver))).toEqual(
        new Set(["memory"]),
      );
  });

  it("binds identity's StepUpCheck in a service that declares @stackra/identity, and nowhere else", () => {
    const step = ["StepUpCheck", "identity"];
    expect(pairs({ ...COMMERCE_IR, packages: ["@stackra/identity"] })).toContainEqual(step);
    expect(pairs({ ...COMMERCE_IR, packages: [] })).not.toContainEqual(step);
    expect(
      pairs({ ...WEB_APP_IR, targets: ["web"], packages: ["@stackra/identity"] }),
    ).not.toContainEqual(step);
    expect(systemDriverDefaults({ ...LOYALTY_KIT_IR, packages: ["@stackra/identity"] })).toEqual(
      [],
    );
  });

  it("binds the issuer's JsonWebKeys with BearerConfig in a service that declares @stackra/app, and nowhere else", () => {
    const keys = ["JsonWebKeys", "oidc"];
    const rows = systemDriverDefaults({ ...COMMERCE_IR, packages: ["@stackra/app"] });
    expect(rows.map(({ port, driver }) => [port.name, driver])).toContainEqual(keys);
    expect(rows.find(({ port }) => port.name === "JsonWebKeys")?.config).toEqual({
      name: "BearerConfig",
      from: "@stackra/app/server",
    });
    expect(pairs({ ...COMMERCE_IR, packages: [] })).not.toContainEqual(keys);
    expect(
      pairs({ ...WEB_APP_IR, targets: ["web"], packages: ["@stackra/app"] }),
    ).not.toContainEqual(keys);
  });

  it("binds the configured ServicePrincipals in a service that declares app and identity, and nowhere else", () => {
    const principals = ["ServicePrincipals", "config"];
    const both = ["@stackra/app", "@stackra/identity"];
    const rows = systemDriverDefaults({ ...COMMERCE_IR, packages: both });
    expect(rows.find(({ port }) => port.name === "ServicePrincipals")).toEqual({
      port: { name: "ServicePrincipals", from: "@stackra/identity/contracts" },
      driver: "config",
      config: { name: "ServicePrincipalsConfig", from: "@stackra/identity" },
    });
    for (const one of both)
      expect(pairs({ ...COMMERCE_IR, packages: [one] })).not.toContainEqual(principals);
    expect(pairs({ ...WEB_APP_IR, targets: ["web"], packages: both })).not.toContainEqual(
      principals,
    );
  });

  it("binds the service session and ZITADEL tokens in a service that declares app, clients and identity, and nowhere else", () => {
    const all = ["@stackra/app", "@stackra/clients", "@stackra/identity"];
    const session = ["ClientSession", "service"];
    const tokens = ["ServiceTokens", "zitadel"];
    const rows = systemDriverDefaults({ ...COMMERCE_IR, packages: all });
    expect(rows.map(({ port, driver }) => [port.name, driver])).toEqual(
      expect.arrayContaining([session, tokens]),
    );
    // each class is named by the entry that exports it, so the generated wiring resolves
    expect(rows.find(({ port }) => port.name === "ClientSession")?.port.from).toBe(
      "@stackra/clients/contracts",
    );
    expect(rows.find(({ port }) => port.name === "ServiceTokens")).toEqual({
      port: { name: "ServiceTokens", from: "@stackra/identity/contracts" },
      driver: "zitadel",
      config: { name: "ServiceTokensConfig", from: "@stackra/identity" },
    });
    for (const missing of all) {
      const some = pairs({ ...COMMERCE_IR, packages: all.filter((name) => name !== missing) });
      expect(some).not.toContainEqual(session);
      expect(some).not.toContainEqual(tokens);
    }
    const app = pairs({ ...WEB_APP_IR, targets: ["web"], packages: all });
    expect(app).not.toContainEqual(session);
    expect(app).not.toContainEqual(tokens);
  });

  it("binds IAM's AccessControl over the store source in a service that declares iam and scope, and nowhere else", () => {
    const all = ["@stackra/iam", "@stackra/scope", "@stackra/database"];
    const access = ["AccessControl", "iam"];
    const source = ["PolicySource", "store"];
    const store = ["PolicySnapshotStore", "postgres"];
    const tree = ["ScopeTree", "postgres"];
    const rows = systemDriverDefaults({ ...COMMERCE_IR, packages: all });
    expect(rows.map(({ port, driver }) => [port.name, driver])).toEqual(
      expect.arrayContaining([access, source, store, tree]),
    );
    // the pipeline's port is the actions contract's, so the iam table keyed `actions.AccessControl` is linked
    expect(rows.find(({ port }) => port.name === "AccessControl")?.port.from).toBe(
      "@stackra/actions/contracts",
    );
    // never the memory source, which holds nothing until loaded and is for tests and local runs only
    expect(rows.map(({ driver }) => driver)).not.toContain("memory");
    // without the scope package the driver's ScopeTree could not be imported: no access row
    const noScope = pairs({ ...COMMERCE_IR, packages: ["@stackra/iam", "@stackra/database"] });
    expect(noScope).not.toContainEqual(access);
    expect(noScope).not.toContainEqual(source);
    expect(noScope).not.toContainEqual(tree);
    // without the database the Postgres rows stay out
    const noDatabase = pairs({ ...COMMERCE_IR, packages: ["@stackra/iam", "@stackra/scope"] });
    expect(noDatabase).toEqual(expect.arrayContaining([access, source]));
    expect(noDatabase).not.toContainEqual(store);
    expect(noDatabase).not.toContainEqual(tree);
    // an app or a package binds none of them
    const app = pairs({ ...WEB_APP_IR, targets: ["web"], packages: all });
    for (const row of [access, source, store, tree]) expect(app).not.toContainEqual(row);
    expect(systemDriverDefaults({ ...LOYALTY_KIT_IR, packages: all })).toEqual([]);
  });

  it("binds the scope chain and IAM's granted scopes in a service that declares iam and scope (STA-3274)", () => {
    const granted = ["GrantedScopes", "iam"];
    const chain = ["ScopeResolver", "chain"];
    // with or without the database: the chain then runs with no session, over the memory tree
    for (const packages of [
      ["@stackra/iam", "@stackra/scope"],
      ["@stackra/iam", "@stackra/scope", "@stackra/database"],
    ])
      expect(pairs({ ...COMMERCE_IR, packages })).toEqual(expect.arrayContaining([granted, chain]));
    const rows = systemDriverDefaults({
      ...COMMERCE_IR,
      packages: ["@stackra/iam", "@stackra/scope"],
    });
    expect(rows.find(({ port }) => port.name === "ScopeResolver")?.port.from).toBe(
      "@stackra/scope/contracts",
    );
    expect(rows.find(({ port }) => port.name === "GrantedScopes")?.port.from).toBe(
      "@stackra/scope/contracts",
    );
    // either package alone binds neither: the chain's grant steps read IAM, and IAM's driver is scope's port
    for (const packages of [
      ["@stackra/iam"],
      ["@stackra/scope"],
      ["@stackra/scope", "@stackra/database"],
    ]) {
      expect(names(packages)).not.toContain("GrantedScopes");
      expect(names(packages)).not.toContain("ScopeResolver");
    }
    // an app binds neither: only a served call resolves a scope
    const app = pairs({
      ...WEB_APP_IR,
      targets: ["web"],
      packages: ["@stackra/iam", "@stackra/scope"],
    });
    expect(app).not.toContainEqual(granted);
    expect(app).not.toContainEqual(chain);
  });

  it("binds the outbox's ports in a service with the outbox, the database and the queue, and nowhere else", () => {
    const all = ["@stackra/outbox", "@stackra/database", "@stackra/queue"];
    expect(pairs({ ...COMMERCE_IR, packages: all })).toEqual(
      expect.arrayContaining([
        ["ChangeFeed", "postgres"],
        ["InboxDriver", "postgres"],
        ["EventPublisher", "broker"],
      ]),
    );
    expect(pairs({ ...COMMERCE_IR, packages: ["@stackra/outbox"] })).not.toContainEqual([
      "EventPublisher",
      "broker",
    ]);
    const feed = ["ChangeFeed", "postgres"];
    expect(
      pairs({ ...COMMERCE_IR, packages: ["@stackra/outbox", "@stackra/database"] }),
    ).toContainEqual(feed);
    expect(
      systemDriverDefaults({
        ...COMMERCE_IR,
        packages: ["@stackra/outbox", "@stackra/database"],
      }).find(({ port }) => port.name === "ChangeFeed")?.port.from,
    ).toBe("@stackra/outbox/contracts");
    expect(pairs({ ...COMMERCE_IR, packages: ["@stackra/outbox"] })).not.toContainEqual(feed);
    const app = pairs({
      ...WEB_APP_IR,
      targets: ["web"],
      packages: ["@stackra/outbox", "@stackra/database"],
    });
    expect(app).not.toContainEqual(feed);
  });

  it("binds the scheduler's store to postgres in a service with the scheduler and a database", () => {
    const store = ["ScheduleDriver", "postgres"];
    expect(
      pairs({ ...COMMERCE_IR, packages: ["@stackra/scheduler", "@stackra/database"] }),
    ).toContainEqual(store);
    expect(pairs({ ...COMMERCE_IR, packages: ["@stackra/scheduler"] })).not.toContainEqual(store);
    // per-scope crons run for each tenant once tenancy and scope are declared too
    const scopes = ["CronScopes", "tenancy"];
    expect(
      pairs({
        ...COMMERCE_IR,
        packages: ["@stackra/tenancy", "@stackra/scheduler", "@stackra/scope"],
      }),
    ).toContainEqual(scopes);
    expect(
      pairs({ ...COMMERCE_IR, packages: ["@stackra/tenancy", "@stackra/scope"] }),
    ).not.toContainEqual(scopes);
  });

  it("binds no access row in a service that declares neither iam nor scope, or only one of them", () => {
    const ports = ["AccessControl", "PolicySource", "PolicySnapshotStore", "ScopeTree"];
    // neither: nothing changes for it, with or without the database
    for (const packages of [[], ["@stackra/database"]])
      for (const port of ports) expect(names(packages)).not.toContain(port);
    // iam only: no decision point, no source and no tree, since the driver cannot read a node without scope
    for (const port of ports) expect(names(["@stackra/iam"])).not.toContain(port);
    // scope only: no decision point, no source and no snapshots; the tree only once the database is declared
    for (const port of ports) expect(names(["@stackra/scope"])).not.toContain(port);
    for (const port of ["AccessControl", "PolicySource", "PolicySnapshotStore"])
      expect(names(["@stackra/scope", "@stackra/database"])).not.toContain(port);
  });

  it("gives a package, and a host without the port's package, none", () => {
    expect(systemDriverDefaults({ ...LOYALTY_KIT_IR, packages: DECLARED })).toEqual([]);
    expect(pairs({ ...WEB_APP_IR, targets: ["ios"], packages: ["@stackra/platform"] })).toEqual([
      ["SystemSettings", "expo"],
      ["SystemPermissions", "memory"],
      ["AppLock", "expo"],
      ["LiveActivities", "expo"],
      ["AppIcon", "expo"],
    ]);
  });
});

describe("emitWiring with a follow-the-system port", () => {
  it("lists the port no constructor injects, defaulting to the driver of the app's runtime", () => {
    const platform: MemberIR["dependencies"][number] = {
      package: "@stackra/platform",
      manifest: {
        member: "platform",
        package: "@stackra/platform",
        version: "0.1.0",
        drivers: [
          {
            port: "SystemSettings",
            key: "platform.SystemSettings",
            candidates: ["expo", "memory"],
            classes: {
              expo: { class: "ExpoSystemSettingsDriver", from: "@stackra/platform/native" },
              memory: { class: "MemorySystemSettingsDriver", from: "@stackra/platform" },
            },
          },
        ],
      },
    };
    const content = emitWiring({
      ...WEB_APP_IR,
      targets: ["ios", "android"],
      dependencies: [...WEB_APP_IR.dependencies, platform],
    });
    for (const line of [
      '      key: "platform.SystemSettings",',
      '      default: "expo",',
      '        "expo": () => import("@stackra/platform/native").then((m) => m.ExpoSystemSettingsDriver),',
    ])
      expect(content).toContain(line);
    expect(content).not.toContain("nativeWiring");
  });

  it("lists a phone port's config row and gives a mixed app a nativeWiring with the Expo driver", () => {
    const platform: MemberIR["dependencies"][number] = {
      package: "@stackra/platform",
      manifest: {
        member: "platform",
        package: "@stackra/platform",
        version: "0.1.0",
        config: [{ key: "app_lock", class: "AppLockConfig", from: "@stackra/platform" }],
        drivers: [
          {
            port: "AppLock",
            key: "platform.AppLock",
            candidates: ["expo", "memory"],
            classes: {
              expo: { class: "ExpoAppLockDriver", from: "@stackra/platform/native" },
              memory: { class: "MemoryAppLockDriver", from: "@stackra/platform" },
            },
          },
        ],
      },
    };
    const content = emitWiring({
      ...WEB_APP_IR,
      targets: ["web", "ios"],
      dependencies: [...WEB_APP_IR.dependencies, platform],
    });
    for (const line of [
      '      key: "platform.AppLock",',
      '      default: "memory",',
      '    { key: "app_lock", provide: AppLockConfig },',
      'import type { Wiring, WiringDriver } from "@stackra/container";',
      '  "platform.AppLock": "expo",',
      "export const nativeWiring = {",
      '    const picked = NATIVE_DEFAULTS[table.key ?? ""];',
      "    return picked === undefined ? table : { ...table, default: picked };",
    ])
      expect(content).toContain(line);
  });
});

/** A declared package's manifest with `drivers` and `services`. */
const dependency = (
  pkg: string,
  member: string,
  rest: Partial<MemberIR["dependencies"][number]["manifest"]>,
): MemberIR["dependencies"][number] => ({
  package: pkg,
  manifest: { member, package: pkg, version: "0.1.0", ...rest },
});

describe("emitWiring with IAM's access control (STA-2810)", () => {
  const iam = dependency("@stackra/iam", "iam", {
    services: [
      {
        class: "PolicyDecisionPointService",
        from: "@stackra/iam",
        deps: [
          { class: { name: "PolicySource", from: "@stackra/iam/contracts" } },
          { class: { name: "DimensionValues", from: "@stackra/iam/contracts" } },
        ],
      },
    ],
    drivers: [
      {
        port: "AccessControl",
        key: "actions.AccessControl",
        candidates: ["iam"],
        classes: {
          iam: {
            class: "IamAccessControlDriver",
            from: "@stackra/iam",
            deps: [
              { class: { name: "PolicyDecisionPointService", from: "@stackra/iam" } },
              { class: { name: "ScopeTree", from: "@stackra/scope/contracts" } },
            ],
          },
        },
      },
      {
        port: "PolicySource",
        key: "iam.PolicySource",
        candidates: ["memory", "store"],
        classes: {
          memory: { class: "MemoryPolicySourceDriver", from: "@stackra/iam" },
          store: {
            class: "StorePolicySourceDriver",
            from: "@stackra/iam",
            deps: [{ class: { name: "PolicySnapshotStore", from: "@stackra/iam/contracts" } }],
          },
        },
      },
      {
        port: "PolicySnapshotStore",
        key: "iam.PolicySnapshotStore",
        candidates: ["memory", "postgres"],
        classes: {
          memory: { class: "MemoryPolicySnapshotStoreDriver", from: "@stackra/iam" },
          postgres: { class: "PostgresPolicySnapshotStoreDriver", from: "@stackra/iam/node" },
        },
      },
      {
        port: "DimensionValues",
        key: "iam.DimensionValues",
        candidates: ["memory"],
        classes: { memory: { class: "MemoryDimensionValuesDriver", from: "@stackra/iam" } },
      },
    ],
  } as Partial<MemberIR["dependencies"][number]["manifest"]>);
  const scope = dependency("@stackra/scope", "scope", {
    drivers: [
      {
        port: "ScopeTree",
        key: "scope.ScopeTree",
        candidates: ["memory", "postgres"],
        classes: {
          memory: { class: "MemoryScopeTreeDriver", from: "@stackra/scope" },
          postgres: { class: "PostgresScopeTreeDriver", from: "@stackra/scope/node" },
        },
      },
    ],
  });
  const database = dependency("@stackra/database", "database", {});

  it("binds AccessControl to iam with the decision point, the store source, Postgres snapshots and the scope tree", () => {
    const content = emitWiring({
      ...COMMERCE_IR,
      dependencies: [...COMMERCE_IR.dependencies, iam, scope, database],
    });
    for (const line of [
      '      key: "actions.AccessControl",',
      '        "iam": () => import("@stackra/iam").then((m) => m.IamAccessControlDriver),',
      '      key: "iam.PolicySource",',
      '      default: "store",',
      '      key: "iam.PolicySnapshotStore",',
      '      default: "postgres",',
      '      key: "scope.ScopeTree",',
      '      key: "iam.DimensionValues",',
    ])
      expect(content).toContain(line);
    expect(content).toMatch(/kind: "service", provide: PolicyDecisionPointService, deps: \[/);
    // the store source is the default, never the memory one
    expect(content).not.toMatch(/key: "iam\.PolicySource",\n {6}default: "memory"/);
  });

  it("writes no access table in a service that declares neither iam nor scope", () => {
    const content = emitWiring({
      ...COMMERCE_IR,
      dependencies: [...COMMERCE_IR.dependencies, database],
    });
    for (const key of [
      "actions.AccessControl",
      "iam.PolicySource",
      "iam.PolicySnapshotStore",
      "scope.ScopeTree",
    ])
      expect(content).not.toContain(`key: "${key}"`);
    expect(content).not.toContain("IamAccessControlDriver");
  });

  it("leaves AccessControl unbound in a service that declares @stackra/iam without @stackra/scope", () => {
    const content = emitWiring({
      ...COMMERCE_IR,
      dependencies: [...COMMERCE_IR.dependencies, iam, database],
    });
    expect(content).not.toContain('key: "actions.AccessControl"');
    expect(content).not.toContain("IamAccessControlDriver");
    expect(content).not.toMatch(/key: "iam\.PolicySource",\n {6}default: "store"/);
  });

  it("leaves AccessControl unbound in a service that does not declare @stackra/iam", () => {
    const content = emitWiring({
      ...COMMERCE_IR,
      dependencies: [...COMMERCE_IR.dependencies, scope, database],
    });
    expect(content).not.toContain('key: "actions.AccessControl"');
  });
});
