/**
 * Stackra file contract:
 * Purpose: unit tests of `generate`: a write run puts the manifest, schemas, wiring and entries on disk; a second run
 *          changes nothing; a check run reports a stale file without writing; a changed identity without `@Renamed`
 *          fails against the committed manifest and writes nothing; a member consuming a workspace service with no
 *          manifest yet gets its manifest alone (with `pass: "manifests"`, or as what a refused run still writes); the root `vitest.config.ts` shim is written,
 *          an authored one that merges `./.stackra/vitest.config` is kept (STA-1297), and any other is refused as
 *          `shim_authored` (STA-1296); a check fails `manifest_unshipped` when a package's `files` leaves the manifest
 *          out, and reports a missing manifest as stale (STA-1308), but not missing gitignored output (STA-1742); an authored root tsdown.config.ts that does not
 *          merge the generated one is `shim_authored`, and a `*.extend.ts` hatch outside the closed set or without its
 *          `Reason:` header is `tool_reason_missing` (STA-1306); an `encore.app` at the repository root is
 *          `encore_app_stray` (STA-1322); an authored `app.json` or root `app.config.ts` beside an iOS app's Expo
 *          config is `shim_authored`, and the shim gen wrote is not (STA-768); a v2 service (authored `src/main.ts`)
 *          gets no entry, tool config or encore.app and passes, while the same service in the v3 shape is still
 *          `generated_dependency_missing` (STA-344); a `.stackra/gen/blueprint.ts` left after the last own macro is gone
 *          is reported by a check run and deleted by a write run (STA-2062); a service's migrations are locked in its
 *          manifest, a new one after them, an edit to a locked one is refused with nothing written, a manifest
 *          missing its lock is stale, a malformed lock is refused, and a package's own migrations are checked but
 *          never locked (STA-2160); a 0.33 service whose committed manifest has no lock is refused on an applied
 *          backfill (under `check` too, which adopts nothing) until `adoptExistingMigrations` locks it once, marked
 *          `grandfathered`, after which `--check` is clean and a banned migration added later is refused despite the
 *          option (STA-2877); and a service with no migration gets an empty `.stackra/migration-safety.json`,
 *          which also replaces one left after the last migration is gone, so a missing file means gen has not run
 *          (STA-2866); and an app whose `src/` holds the `functions/` and `constants/` groups generates clean
 *          (STA-2937); a `@Deprecated` service and field land in the manifest's `deprecations` and the field's
 *          schema, and the action injecting the service is warned `deprecated_use` while the run still writes
 *          (STA-2836); and a service's compiled migration stream is committed output (STA-2788), its engine copy
 *          engine-tree output written only into the engine root (ADR 0091, amendment of 2026-12-09):
 *          written deterministically, and a check fails on committed SQL edited by hand, on sources the committed SQL
 *          has not caught up with, on a missing file and on a leftover one (which a write run deletes), while a
 *          manifests pass leaves them alone; and `stackra gen`'s own order (a manifests pass, then a full run, twice)
 *          writes nothing the second time: 0.34.0's manifests pass deleted every compiled file and the full run wrote
 *          them back, so each run rewrote them all (STA-3462, R18). A service's engine tree is written only with an
 *          engine root, links the member beside it, and never lands in the member; an older Stackra's engine output
 *          in the member is refused by a check (`engine_output_in_member`) and deleted by a write run, a file gen did
 *          not write there kept and warned.
 * Boundary: test only; writes the shop fixture under `.cache/` and runs gen on it.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0294 (decisions 10 and 22); ADR 0295 (decision 5); ADR 0159
 *                     (2026-10-23 note: the SHA-256 lock); STA-2160; ADR 0294 (amendment of 2026-11-30, STA-2937);
 *                     STA-2877; STA-2788; ADR 0091 (amendment of 2026-12-09); STA-3916.
 */
import {
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  readlinkSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { basename, dirname, join } from "node:path";

import { describe, expect, it } from "@stackra/testing";

import { GENERATED_NOTICE } from "#core/constants/generated-notice.constant";
import { generate } from "#node/functions/generate.function";
import { SHOP_SOURCES } from "#node/__tests__/fixtures/shop-sources.fixture";
import { writeFixtureMember } from "#node/__tests__/fixtures/write-fixture-member";

describe("generate", () => {
  it("writes, then finds nothing to change, then checks", async () => {
    const root = writeFixtureMember("shop", SHOP_SOURCES);
    const first = await generate(root);
    expect(first.errors).toEqual([]);
    expect(first.changed).toEqual(
      expect.arrayContaining([
        "stackra.manifest.json",
        ".stackra/gen/wiring.ts",
        ".stackra/entry/node.ts",
      ]),
    );
    expect(existsSync(join(root, ".stackra/gen/schemas/shop.ts"))).toBe(true);
    const manifest = JSON.parse(readFileSync(join(root, "stackra.manifest.json"), "utf8")) as {
      actions: { key: string }[];
    };
    expect(manifest.actions.map((action) => action.key)).toEqual(["shop.order.cancel@1"]);

    expect((await generate(root)).changed).toEqual([]);

    writeFileSync(join(root, ".stackra/gen/wiring.ts"), "// edited by hand\n");
    const check = await generate(root, { check: true });
    expect(check.changed).toEqual([".stackra/gen/wiring.ts"]);
    expect(readFileSync(join(root, ".stackra/gen/wiring.ts"), "utf8")).toBe("// edited by hand\n");
  });

  it("imports each schemas file in the test setup, and a check flags a setup whose modules changed (STA-2032)", async () => {
    const root = writeFixtureMember("shop", SHOP_SOURCES);
    expect((await generate(root)).errors).toEqual([]);
    const setupPath = join(root, ".stackra/vitest.setup.ts");
    const setup = readFileSync(setupPath, "utf8");
    expect(setup).toContain('import "./gen/schemas/shop.ts";');
    expect(setup).not.toContain("loadMemberSchemas");

    // A setup written before the module existed, or after one was removed, no longer matches: `--check` reports it.
    writeFileSync(setupPath, setup.replace('import "./gen/schemas/shop.ts";\n', ""));
    expect((await generate(root, { check: true })).changed).toEqual([".stackra/vitest.setup.ts"]);
    writeFileSync(
      setupPath,
      setup.replace('import "./gen/schemas/shop.ts";', 'import "./gen/schemas/gone.ts";'),
    );
    expect((await generate(root, { check: true })).changed).toEqual([".stackra/vitest.setup.ts"]);
  });

  it("writes the integration-tier config only for a member with an .int.test.ts (STA-1819)", async () => {
    const root = writeFixtureMember("shop", SHOP_SOURCES);
    await generate(root);
    expect(existsSync(join(root, ".stackra/vitest.int.config.ts"))).toBe(false);
    const test = join(root, "src/node/__tests__/orders.int.test.ts");
    mkdirSync(dirname(test), { recursive: true });
    writeFileSync(test, "");
    const result = await generate(root);
    expect(result.errors).toEqual([]);
    expect(result.changed).toContain(".stackra/vitest.int.config.ts");
    expect(readFileSync(join(root, ".stackra/vitest.int.config.ts"), "utf8")).toContain(
      "export default intTier(config);",
    );
  });

  it("writes the load-tier config only for a member with a .load.test.ts (STA-317)", async () => {
    const root = writeFixtureMember("shop", SHOP_SOURCES);
    await generate(root);
    expect(existsSync(join(root, ".stackra/vitest.load.config.ts"))).toBe(false);
    const test = join(root, "src/node/__tests__/orders.load.test.ts");
    mkdirSync(dirname(test), { recursive: true });
    writeFileSync(test, "");
    const result = await generate(root);
    expect(result.errors).toEqual([]);
    expect(result.changed).toContain(".stackra/vitest.load.config.ts");
    expect(readFileSync(join(root, ".stackra/vitest.load.config.ts"), "utf8")).toContain(
      "export default loadTier(config);",
    );
  });

  it("writes the e2e app and Playwright config only for a package with an .e2e.page.tsx", async () => {
    const root = writeFixtureMember("shop", SHOP_SOURCES);
    await generate(root);
    expect(existsSync(join(root, ".stackra/playwright.e2e.config.ts"))).toBe(false);
    expect(existsSync(join(root, ".stackra/e2e"))).toBe(false);
    const page = join(root, "src/node/__tests__/orders.e2e.page.tsx");
    mkdirSync(dirname(page), { recursive: true });
    writeFileSync(page, "export default () => null;\n");
    const result = await generate(root);
    expect(result.errors).toEqual([]);
    expect(result.changed).toEqual(
      expect.arrayContaining([
        ".stackra/e2e/index.html",
        ".stackra/e2e/main.tsx",
        ".stackra/e2e/vite.config.ts",
        ".stackra/playwright.e2e.config.ts",
      ]),
    );
    expect(readFileSync(join(root, ".stackra/playwright.e2e.config.ts"), "utf8")).toContain(
      "packageE2ePreset",
    );
  });

  it("refuses a changed identity without @Renamed", async () => {
    const root = writeFixtureMember("shop", SHOP_SOURCES);
    await generate(root);
    const action = join(root, "src/node/actions/cancel-order.action.ts");
    writeFileSync(
      action,
      readFileSync(action, "utf8").replace('key: "order.cancel"', 'key: "order.void"'),
    );
    const permissions = join(root, "src/node/access/order.permissions.ts");
    writeFileSync(
      permissions,
      readFileSync(permissions, "utf8").replace("static readonly cancel", "static readonly void"),
    );
    const result = await generate(root);
    expect(result.errors.map((error) => error.code)).toEqual(["identity_changed"]);
    expect(result.changed).toEqual([]);
  });

  it("records @Deprecated in the manifest and warns where the member uses it, still writing (STA-2836)", async () => {
    const service = "src/core/services/shop.service.ts";
    const input = "src/node/schemas/cancel-order-input.schema.ts";
    const root = writeFixtureMember("shop", {
      ...SHOP_SOURCES,
      [service]: (SHOP_SOURCES[service] ?? "")
        .replace(
          'import { Clock } from "@stackra/contracts";',
          'import { Clock } from "@stackra/contracts";\nimport { Deprecated } from "@stackra/validation";',
        )
        .replace(
          "@Lifetime(Lifetime.Request)",
          '@Lifetime(Lifetime.Request)\n@Deprecated({ since: "1.0.0", sunset: "2.0.0", replacement: "OrderService" })',
        ),
      [input]: (SHOP_SOURCES[input] ?? "")
        .replace("import { Int, Schema,", "import { Deprecated, Int, Schema,")
        .replace("  @Trim\n", '  @Deprecated({ since: "1.0.0", sunset: "2.0.0" })\n  @Trim\n'),
    });
    const result = await generate(root);
    expect(result.errors).toEqual([]);
    expect(
      result.warnings?.map((warning) => [warning.code, warning.subject, warning.fix]),
    ).toContainEqual([
      "deprecated_use",
      "CancelOrderAction",
      "use OrderService instead of ShopService (a service of this member) before 2.0.0, when it is removed",
    ]);
    const manifest = JSON.parse(readFileSync(join(root, "stackra.manifest.json"), "utf8")) as {
      deprecations: unknown[];
      schemas: Record<string, { properties: Record<string, unknown> }>;
    };
    expect(manifest.deprecations).toEqual([
      {
        kind: "field",
        name: "CancelOrderInput",
        member: "reason",
        module: "shop",
        since: "1.0.0",
        sunset: "2.0.0",
      },
      {
        kind: "service",
        name: "ShopService",
        module: "shop",
        since: "1.0.0",
        sunset: "2.0.0",
        replacement: "OrderService",
      },
    ]);
    expect(manifest.schemas["shop.CancelOrderInput"]?.properties["reason"]).toMatchObject({
      deprecated: true,
      "x-stackra-sunset": "2.0.0",
    });
  });
});

/** A member injecting the catalogue client, with a catalogue folder (no manifest yet) beside it. */
function waitingMember(): string {
  const root = writeFixtureMember("channels", {
    "src/core/services/sync.service.ts": [
      'import { Service } from "@stackra/container";',
      'import type { CatalogueClient } from "#stackra/clients/catalogue";',
      "export class SyncService extends Service {",
      "  constructor(private readonly catalogue: CatalogueClient) {",
      "    super();",
      "  }",
      "}",
      "",
    ].join("\n"),
  });
  mkdirSync(join(dirname(root), "catalogue"), { recursive: true });
  writeFileSync(join(dirname(root), "catalogue", "package.json"), "{}");
  return root;
}

describe("generate across a cycle between services", () => {
  it("writes the manifest alone in the manifest pass", async () => {
    const root = waitingMember();
    const result = await generate(root, { pass: "manifests" });
    expect(result.errors).toEqual([]);
    expect(result.changed).toEqual(["stackra.manifest.json"]);
    expect(existsSync(join(root, ".stackra/gen/wiring.ts"))).toBe(false);
  });

  it("refuses the full run but still writes the manifest", async () => {
    const root = waitingMember();
    const result = await generate(root);
    expect(result.errors.map((error) => error.code)).toEqual(["client_service_unknown"]);
    expect(result.changed).toEqual(["stackra.manifest.json"]);
    expect(existsSync(join(root, ".stackra/gen/wiring.ts"))).toBe(false);
    expect((await generate(root, { check: true })).changed).toEqual([]);
  });
});

describe("generate's root Vitest shim (STA-1296)", () => {
  it("writes the shim that re-exports the generated config", async () => {
    const root = writeFixtureMember("shop", SHOP_SOURCES);
    expect((await generate(root)).errors).toEqual([]);
    expect(readFileSync(join(root, "vitest.config.ts"), "utf8")).toContain(
      'export { default } from "./.stackra/vitest.config";',
    );
  });

  it("refuses to replace an authored root vitest.config.ts", async () => {
    const root = writeFixtureMember("shop", {
      ...SHOP_SOURCES,
      "vitest.config.ts": "export default {};\n",
    });
    const result = await generate(root);
    expect(result.errors.map((error) => error.code)).toEqual(["shim_authored"]);
    expect(readFileSync(join(root, "vitest.config.ts"), "utf8")).toBe("export default {};\n");
  });

  it("keeps an authored root vitest.config.ts that merges the generated config (STA-1297)", async () => {
    const authored =
      'import { mergeConfig } from "vitest/config";\n\nimport generated from "./.stackra/vitest.config";\n\n' +
      "export default mergeConfig(generated, { test: { testTimeout: 10_000 } });\n";
    const root = writeFixtureMember("shop", { ...SHOP_SOURCES, "vitest.config.ts": authored });
    const result = await generate(root);
    expect(result.errors).toEqual([]);
    expect(result.files.map((file) => file.path)).not.toContain("vitest.config.ts");
    expect(readFileSync(join(root, "vitest.config.ts"), "utf8")).toBe(authored);
    expect(existsSync(join(root, ".stackra/vitest.config.ts"))).toBe(true);
  });

  it("keeps an authored root vitest.config.ts that loads the generated config at run time (STA-2939)", async () => {
    const authored =
      'import { loadGeneratedConfig } from "@stackra/vitest-config/generated";\n' +
      'import { mergeConfig } from "vitest/config";\n\n' +
      'const generated = await loadGeneratedConfig(new URL("./.stackra/vitest.config.ts", import.meta.url));\n\n' +
      "export default mergeConfig(generated, { test: { testTimeout: 10_000 } });\n";
    const root = writeFixtureMember("shop", { ...SHOP_SOURCES, "vitest.config.ts": authored });
    const result = await generate(root);
    expect(result.errors).toEqual([]);
    expect(readFileSync(join(root, "vitest.config.ts"), "utf8")).toBe(authored);
    expect(existsSync(join(root, ".stackra/vitest.config.ts"))).toBe(true);
  });

  it("names loadGeneratedConfig in the fix of a refused root vitest.config.ts (STA-2939)", async () => {
    const root = writeFixtureMember("shop", {
      ...SHOP_SOURCES,
      "vitest.config.ts": "export default {};\n",
    });
    const [refused] = (await generate(root)).errors;
    expect(refused?.fix).toContain("loadGeneratedConfig");
    expect(refused?.fix).toContain("@stackra/vitest-config/generated");
  });
});

describe("generate's tool configs and code hatches (STA-1306)", () => {
  it("refuses an authored root tsdown.config.ts that does not merge the generated one", async () => {
    const root = writeFixtureMember("shop", {
      ...SHOP_SOURCES,
      "tsdown.config.ts": "export default {};\n",
    });
    const result = await generate(root);
    expect(result.errors.map((error) => `${error.code} ${error.file}`)).toEqual([
      "shim_authored tsdown.config.ts",
    ]);
    expect(existsSync(join(root, ".stackra/gen/wiring.ts"))).toBe(false);
  });

  it("keeps an authored root tsdown.config.ts that imports the generated one", async () => {
    const root = writeFixtureMember("shop", {
      ...SHOP_SOURCES,
      "tsdown.config.ts":
        'import generated from "./.stackra/tsdown.config";\n\nexport default generated;\n',
    });
    expect((await generate(root)).errors).toEqual([]);
  });

  it("refuses a hatch outside the closed set or without its Reason: header", async () => {
    const root = writeFixtureMember("shop", {
      ...SHOP_SOURCES,
      "metro.extend.ts": "export default {};\n",
      "webpack.extend.ts": "// Reason: legacy loader\nexport default {};\n",
      "vite.extend.ts":
        "/**\n * Reason: the PWA plugin needs a custom manifest path.\n */\nexport default {};\n",
    });
    const result = await generate(root);
    expect(result.errors.map((error) => `${error.code} ${error.file}`)).toEqual([
      "tool_reason_missing metro.extend.ts",
      "tool_reason_missing webpack.extend.ts",
    ]);
  });
});

/**
 * A service shaped like services/example: a root module, an authored tsdown.config.ts and only its dependencies (no
 * `@stackra/app` or `@stackra/vitest-config`); with `main`, the authored `src/main.ts` of the v2 shape (STA-344).
 */
function exampleService(main: boolean): string {
  const root = writeFixtureMember("example", {
    "stackra.config.ts":
      'import { defineService } from "@stackra/contracts";\n\nexport default defineService({});\n',
    "src/example.module.ts":
      'import { Module } from "@stackra/container";\n\nexport class ExampleModule extends Module({ imports: [] }) {}\n',
    "tsdown.config.ts": 'export default { entry: ["src/main.ts"] };\n',
    ...(main ? { "src/main.ts": 'process.stdout.write("hello\\n");\n' } : {}),
  });
  const path = join(root, "package.json");
  // services/example's own dependencies, so nothing else the fixture declares changes what gen writes.
  const pkg = JSON.parse(readFileSync(path, "utf8")) as Record<string, unknown>;
  pkg["dependencies"] = {
    "@stackra/container": "workspace:*",
    "@stackra/tsdown-config": "workspace:*",
    // Its generated Encore files import it (STA-2194).
    "encore.dev": "catalog:",
  };
  writeFileSync(path, JSON.stringify(pkg));
  return root;
}

describe("generate's v2 services (authored src/main.ts, until STA-344)", () => {
  it("writes no entry, tool config or encore.app for a v2 service and refuses nothing", async () => {
    const root = exampleService(true);
    const result = await generate(root);
    expect(result.errors).toEqual([]);
    expect(result.changed).toContain("stackra.manifest.json");
    for (const path of [
      ".stackra/entry/server.ts",
      ".stackra/vitest.config.ts",
      ".stackra/tsdown.config.ts",
      "encore.app",
      "vitest.config.ts",
    ])
      expect(existsSync(join(root, path))).toBe(false);
  });

  it("refuses a v2 service that runs @stackra/app, which no generated environment.ts would serve (STA-1571)", async () => {
    const root = exampleService(true);
    const path = join(root, "package.json");
    const pkg = JSON.parse(readFileSync(path, "utf8")) as { dependencies: Record<string, string> };
    pkg.dependencies["@stackra/app"] = "workspace:*";
    writeFileSync(path, JSON.stringify(pkg));
    const result = await generate(root);
    expect(result.errors.map((error) => `${error.code} ${error.file}`)).toContain(
      "authored_main_environment src/main.ts",
    );
    expect(existsSync(join(root, "stackra-encore/example/environment.ts"))).toBe(false);
  });

  it("reports, then deletes, a blueprint.ts left over after the last own macro is gone", async () => {
    const root = exampleService(true);
    const stale = join(root, ".stackra/gen/blueprint.ts");
    mkdirSync(dirname(stale), { recursive: true });
    writeFileSync(
      stale,
      'import type { GoneMacro } from "#modules/example/database/macros/gone.macro";\n',
    );
    expect((await generate(root, { check: true })).changed).toContain(".stackra/gen/blueprint.ts");
    expect(existsSync(stale)).toBe(true);
    expect((await generate(root)).changed).toContain(".stackra/gen/blueprint.ts");
    expect(existsSync(stale)).toBe(false);
  });

  /** runway reads a missing file as "gen has not run", so a service with no migration says so with no rows. */
  it("writes an empty migration-safety.json for a service with no migration", async () => {
    const root = exampleService(true);
    const file = join(root, ".stackra/migration-safety.json");
    expect((await generate(root)).changed).toContain(".stackra/migration-safety.json");
    expect(JSON.parse(readFileSync(file, "utf8"))).toEqual({
      schema: "stackra.migration-safety/v1",
      migrations: [],
    });
  });

  /** runway would class migrations that are gone, so a leftover safety file is rewritten without them. */
  it("reports, then rewrites, a migration-safety.json left over after the last migration is gone", async () => {
    const root = exampleService(true);
    const stale = join(root, ".stackra/migration-safety.json");
    mkdirSync(dirname(stale), { recursive: true });
    const gone = {
      schema: "stackra.migration-safety/v1",
      migrations: [
        { id: "example.0001_gone", destructive: true, files: ["0001_example_0001_gone"] },
      ],
    };
    writeFileSync(stale, JSON.stringify(gone));
    expect((await generate(root, { check: true })).changed).toContain(
      ".stackra/migration-safety.json",
    );
    expect(JSON.parse(readFileSync(stale, "utf8"))).toEqual(gone);
    expect((await generate(root)).changed).toContain(".stackra/migration-safety.json");
    expect(JSON.parse(readFileSync(stale, "utf8"))).toMatchObject({ migrations: [] });
  });

  it("still refuses a v3 service that does not declare what its generated files import", async () => {
    const result = await generate(exampleService(false));
    expect(result.errors.map((error) => error.code)).not.toEqual([]);
    expect(result.errors.every((error) => error.code === "generated_dependency_missing")).toBe(
      true,
    );
    expect(result.errors.map((error) => error.subject)).toEqual(
      expect.arrayContaining(["@stackra/app", "@stackra/vitest-config"]),
    );
    expect(result.changed).not.toContain(".stackra/entry/server.ts");
  });
});

/** An iOS app member: `defineApp` with a bundle id, so gen writes the Expo config and its root shim. */
const IOS_APP: Readonly<Record<string, string>> = {
  "stackra.config.ts": [
    'import { ApiArea, defineApp, Target } from "@stackra/contracts";',
    "",
    "export default defineApp({",
    "  targets: [Target.Ios],",
    "  area: ApiArea.App,",
    '  name: "Acme",',
    '  scheme: "acme",',
    '  ios: { bundleId: "com.acme.app" },',
    "});",
    "",
  ].join("\n"),
  "src/types/acme.type.ts": "export type Acme = string;\n",
};

describe("generate's Expo config shim (STA-768)", () => {
  it("refuses an authored app.json and an authored root app.config.ts", async () => {
    const root = writeFixtureMember("mobile", {
      ...IOS_APP,
      "app.json": '{ "expo": { "name": "Acme" } }\n',
      "app.config.ts": 'export default { name: "Acme" };\n',
    });
    const result = await generate(root);
    expect(
      result.errors.filter((error) => error.code === "shim_authored").map((error) => error.subject),
    ).toEqual(["app.json", "app.config.ts"]);
    expect(readFileSync(join(root, "app.config.ts"), "utf8")).toBe(
      'export default { name: "Acme" };\n',
    );
  });

  it("does not refuse the shim gen wrote on a second run", async () => {
    const root = writeFixtureMember("mobile", IOS_APP);
    expect((await generate(root)).errors).toEqual([]);
    expect(readFileSync(join(root, "app.config.ts"), "utf8")).toContain(
      'export { default } from "./.stackra/app.config";',
    );
    expect((await generate(root)).errors).toEqual([]);
  });
});

/** The app groups of plain functions and fixed values (ADR 0294 amendment of 2026-11-30, STA-2937). */
const APP_FUNCTIONS_AND_CONSTANTS: Readonly<Record<string, string>> = {
  "src/constants/greeting.constant.ts": 'export const GREETING_PREFIX = "Hello";\n',
  "src/functions/format-greeting.function.ts": [
    'import { GREETING_PREFIX } from "../constants/greeting.constant";',
    "",
    "export function formatGreeting(name: string): string {",
    "  return `${GREETING_PREFIX}, ${name}`;",
    "}",
    "",
  ].join("\n"),
};

describe("generate's app groups functions/ and constants/ (STA-2937)", () => {
  it("generates an app whose src/ holds functions/ and constants/, and a second run changes nothing", async () => {
    const root = writeFixtureMember("mobile", { ...IOS_APP, ...APP_FUNCTIONS_AND_CONSTANTS });
    expect((await generate(root)).errors).toEqual([]);
    const again = await generate(root);
    expect(again.errors).toEqual([]);
    expect(again.changed).toEqual([]);
    expect((await generate(root, { check: true })).errors).toEqual([]);
  });
});

/** Sets `files` in the member's package.json. */
const shipping = (root: string, files: readonly string[]): void => {
  const path = join(root, "package.json");
  writeFileSync(path, JSON.stringify({ ...JSON.parse(readFileSync(path, "utf8")), files }));
};

describe("generate's shipped manifest check (STA-1308)", () => {
  it("fails a check when package.json `files` leaves the manifest out", async () => {
    const root = writeFixtureMember("shop", SHOP_SOURCES);
    expect((await generate(root)).errors).toEqual([]);
    shipping(root, ["dist", "src"]);
    const check = await generate(root, { check: true });
    expect(check.errors.map((error) => error.code)).toEqual(["manifest_unshipped"]);
    shipping(root, ["dist", "src", "stackra.manifest.json"]);
    expect((await generate(root, { check: true })).errors).toEqual([]);
  });

  it("reports a missing manifest as stale", async () => {
    const root = writeFixtureMember("shop", SHOP_SOURCES);
    expect((await generate(root)).errors).toEqual([]);
    rmSync(join(root, "stackra.manifest.json"));
    expect((await generate(root, { check: true })).changed).toEqual(["stackra.manifest.json"]);
  });

  it("passes a clean clone, which has no gitignored output yet (STA-1742)", async () => {
    const root = writeFixtureMember("shop", SHOP_SOURCES);
    expect((await generate(root)).errors).toEqual([]);
    rmSync(join(root, ".stackra"), { recursive: true, force: true });
    rmSync(join(root, "vitest.config.ts"), { force: true });
    const check = await generate(root, { check: true });
    expect(check.errors).toEqual([]);
    expect(check.changed).toEqual([]);
    expect(existsSync(join(root, ".stackra"))).toBe(false);
  });
});

/** A fake `@stackra/database` whose `compileMigration` writes one `create table` per `schema.create` call. */
const FAKE_DATABASE: Readonly<Record<string, string>> = {
  "node_modules/@stackra/database/package.json": JSON.stringify({
    name: "@stackra/database",
    type: "module",
    exports: { ".": { types: "./index.d.ts", default: "./index.js" } },
  }),
  "node_modules/@stackra/database/index.d.ts": [
    "export declare abstract class Migration { abstract up(schema: { create(table: string): void }): void }",
    "",
  ].join("\n"),
  "node_modules/@stackra/database/index.js": [
    "export class Macro {}",
    "export class Migration {}",
    "export const compileMigration = (type) => {",
    "  const tables = [];",
    "  new type().up({ create: (table) => { tables.push(table); } });",
    "  return {",
    "    after: [],",
    "    steps: tables.map((table) => ({ sql: ['create table ' + table], transactional: true, inverse: false })),",
    "  };",
    "};",
    "",
  ].join("\n"),
};

/** The source of the migration `<stem>` that creates `table`; its class is named after the file, as gen requires. */
const migrationSource = (stem: string, table: string): string =>
  [
    'import { Migration } from "@stackra/database";',
    "",
    `export class ${stem.replaceAll(/(?:^|-)([a-z])/g, (_match, letter: string) => letter.toUpperCase())}Migration extends Migration {`,
    "  up(schema: { create(table: string): void }): void {",
    `    schema.create("${table}");`,
    "  }",
    "}",
    "",
  ].join("\n");

/** The service's `shop` migration `NNNN-<stem>` that creates `table`. */
const shopMigration = (number: string, stem: string, table: string): Record<string, string> => ({
  [`src/modules/shop/database/migrations/${number}-${stem}.migration.ts`]: migrationSource(
    stem,
    table,
  ),
});

/**
 * A fake `@stackra/database` whose `compileMigration` also takes `schema.sql`: each `create` and each raw statement
 * is one step, so a migration can hold a statement ADR 0159 bans (STA-2877).
 */
const SQL_DATABASE: Readonly<Record<string, string>> = {
  ...FAKE_DATABASE,
  "node_modules/@stackra/database/index.d.ts": [
    "export declare abstract class Migration {",
    "  abstract up(schema: { create(table: string): void; sql(statement: string): void }): void",
    "}",
    "",
  ].join("\n"),
  "node_modules/@stackra/database/index.js": [
    "export class Macro {}",
    "export class Migration {}",
    "export const compileMigration = (type) => {",
    "  const steps = [];",
    "  const step = (sql) => steps.push({ sql: [sql], transactional: true, inverse: false });",
    "  new type().up({ create: (table) => step('create table ' + table), sql: (statement) => step(statement) });",
    "  return { after: [], steps };",
    "};",
    "",
  ].join("\n"),
};

/** The service's `shop` migration `NNNN-<stem>` that runs the raw statement `sql`, its class named after the file. */
const sqlMigration = (number: string, stem: string, sql: string): Record<string, string> => ({
  [`src/modules/shop/database/migrations/${number}-${stem}.migration.ts`]: [
    'import { Migration } from "@stackra/database";',
    "",
    `export class ${stem.replaceAll(/(?:^|-)([a-z])/g, (_match, letter: string) => letter.toUpperCase())}Migration extends Migration {`,
    "  up(schema: { sql(statement: string): void }): void {",
    `    schema.sql(${JSON.stringify(sql)});`,
    "  }",
    "}",
    "",
  ].join("\n"),
});

/** The committed manifest of `root`. */
const manifestOf = (root: string): Record<string, unknown> =>
  JSON.parse(readFileSync(join(root, "stackra.manifest.json"), "utf8")) as Record<string, unknown>;

describe("generate's migration lock (STA-2160)", () => {
  it("locks a service's migrations in its manifest, then refuses a change to a locked one", async () => {
    const root = exampleService(true);
    for (const [path, content] of Object.entries({
      ...FAKE_DATABASE,
      ...shopMigration("0001", "create-shops", "shops"),
    })) {
      mkdirSync(dirname(join(root, path)), { recursive: true });
      writeFileSync(join(root, path), content);
    }
    expect((await generate(root)).errors).toEqual([]);
    const locked = manifestOf(root)["migrations"] as { id: string; sha256: string }[];
    expect(locked.map((entry) => entry.id)).toEqual(["shop.0001_create_shops"]);
    expect(locked[0]?.sha256).toMatch(/^[0-9a-f]{64}$/);
    expect((await generate(root, { check: true })).changed).toEqual([]);

    // A new migration is locked after the first; the first stays as it was.
    const second = shopMigration("0002", "create-carts", "carts");
    for (const [path, content] of Object.entries(second)) writeFileSync(join(root, path), content);
    expect((await generate(root)).errors).toEqual([]);
    const grown = manifestOf(root)["migrations"] as { id: string; sha256: string }[];
    expect(grown.map((entry) => entry.id)).toEqual([
      "shop.0001_create_shops",
      "shop.0002_create_carts",
    ]);
    expect(grown[0]).toEqual(locked[0]);

    // Editing the locked first migration is refused, and neither the manifest nor the SQL moves.
    const before = readFileSync(join(root, "stackra.manifest.json"), "utf8");
    for (const [path, content] of Object.entries(shopMigration("0001", "create-shops", "stores")))
      writeFileSync(join(root, path), content);
    const refused = await generate(root);
    expect(refused.errors.map((error) => [error.code, error.subject])).toEqual([
      ["migration_locked_changed", "shop.0001_create_shops"],
    ]);
    expect(readFileSync(join(root, "stackra.manifest.json"), "utf8")).toBe(before);
    expect(
      readFileSync(join(root, ".stackra/migrations/0001_shop_0001_create_shops.up.sql"), "utf8"),
    ).toContain("create table shops");
  });

  it("reports a service manifest without its lock as stale, and refuses a malformed lock", async () => {
    const root = exampleService(true);
    for (const [path, content] of Object.entries({
      ...FAKE_DATABASE,
      ...shopMigration("0001", "create-shops", "shops"),
    })) {
      mkdirSync(dirname(join(root, path)), { recursive: true });
      writeFileSync(join(root, path), content);
    }
    expect((await generate(root)).errors).toEqual([]);
    const manifest = manifestOf(root);
    const path = join(root, "stackra.manifest.json");
    writeFileSync(path, JSON.stringify({ ...manifest, migrations: undefined }));
    expect((await generate(root, { check: true })).changed).toContain("stackra.manifest.json");

    writeFileSync(path, JSON.stringify({ ...manifest, migrations: [{ id: "shop.0001" }] }));
    expect((await generate(root)).errors.map((error) => error.code)).toEqual([
      "migration_lock_malformed",
    ]);
  });

  /** A 0.33 app's first 0.34 run: its applied backfill blocks gen until the one-time adoption locks it (STA-2877). */
  it("adopts a 0.33 service's applied migrations once, then holds new ones to the ban", async () => {
    // The 0.33 app: a committed manifest with no `migrations` section, since 0.33 wrote no lock.
    const root = exampleService(true);
    expect((await generate(root)).errors).toEqual([]);
    expect(manifestOf(root)).not.toHaveProperty("migrations");
    const before = readFileSync(join(root, "stackra.manifest.json"), "utf8");
    for (const [path, content] of Object.entries({
      ...SQL_DATABASE,
      ...sqlMigration("0001", "backfill-shops", "update shop.shops set note = 1"),
    })) {
      mkdirSync(dirname(join(root, path)), { recursive: true });
      writeFileSync(join(root, path), content);
    }

    // The plain run refuses the applied backfill, names the adoption, and writes nothing.
    const refused = await generate(root);
    expect(refused.errors.map((error) => [error.code, error.subject])).toEqual([
      ["migration_banned", "shop.0001_backfill_shops step 1 statement 1"],
    ]);
    expect(refused.errors[0]?.fix).toContain("stackra gen --adopt-existing-migrations");
    expect(readFileSync(join(root, "stackra.manifest.json"), "utf8")).toBe(before);
    // A check judges the committed lock as it is, so the option adopts nothing under it.
    const checked = await generate(root, { check: true, adoptExistingMigrations: true });
    expect(checked.errors.map((error) => error.code)).toEqual(["migration_banned"]);

    // The adoption locks it, marked, with a warning; the committed result then checks clean.
    const adopted = await generate(root, { adoptExistingMigrations: true });
    expect(adopted.errors).toEqual([]);
    expect(adopted.warnings?.map((warning) => warning.code)).toContain("migration_banned_adopted");
    expect(manifestOf(root)["migrations"]).toEqual([
      {
        id: "shop.0001_backfill_shops",
        sha256: expect.stringMatching(/^[0-9a-f]{64}$/),
        grandfathered: true,
      },
    ]);
    expect((await generate(root, { check: true })).changed).toEqual([]);

    // A banned migration written after the lock is refused, the option or not.
    for (const [path, content] of Object.entries(
      sqlMigration("0002", "backfill-more", "update shop.shops set note = 2"),
    ))
      writeFileSync(join(root, path), content);
    const later = await generate(root, { adoptExistingMigrations: true });
    expect(later.errors.map((error) => [error.code, error.subject])).toEqual([
      ["migration_banned", "shop.0002_backfill_more step 1 statement 1"],
    ]);
    expect(later.errors[0]?.fix).not.toContain("--adopt-existing-migrations");
  });

  it("checks a package's own migrations but locks none: the services that host it lock them", async () => {
    const root = writeFixtureMember("shop", {
      ...SHOP_SOURCES,
      ...FAKE_DATABASE,
      "src/node/database/migrations/0001-create-shops.migration.ts": migrationSource(
        "create-shops",
        "shops",
      ),
    });
    const path = join(root, "package.json");
    const pkg = JSON.parse(readFileSync(path, "utf8")) as { dependencies: Record<string, string> };
    writeFileSync(
      path,
      JSON.stringify({
        ...pkg,
        dependencies: { ...pkg.dependencies, "@stackra/database": "workspace:*" },
      }),
    );
    const result = await generate(root);
    expect(result.errors).toEqual([]);
    expect(result.changed).toContain(
      ".stackra/tests/migrations/0001_shop_0001_create_shops.up.sql",
    );
    expect(manifestOf(root)).not.toHaveProperty("migrations");
  });
});

/**
 * A v3 service in its own fixture workspace (a `pnpm-workspace.yaml` and a root runway without the engine block
 * 0.34.0 removed, V13), so gen writes its Encore files; `sideEffects` is the package.json field, left out when undefined.
 */
function encoreService(sideEffects: boolean | undefined): string {
  const root = writeFixtureMember("ledger", {
    "stackra.config.ts":
      'import { ApiArea, defineService } from "@stackra/contracts";\n\nexport default defineService({ area: ApiArea.App });\n',
  });
  writeFileSync(join(dirname(root), "pnpm-workspace.yaml"), "packages:\n  - ledger\n");
  writeFileSync(join(dirname(root), "runway.yaml"), "version: 3\n");
  const path = join(root, "package.json");
  const pkg = JSON.parse(readFileSync(path, "utf8")) as Record<string, unknown>;
  if (sideEffects !== undefined) pkg["sideEffects"] = sideEffects;
  writeFileSync(path, JSON.stringify(pkg));
  return root;
}

/**
 * The engine root a test gives a member: outside the member, beside the fixture workspace, as `engineRootOf` puts it
 * outside the source tree (ADR 0091, amendment of 2026-12-09).
 */
const engineOf = (root: string): string => join(dirname(root), ".engine", basename(root));

describe("generate's Encore side effects (STA-2794)", () => {
  it('refuses a service whose package.json says "sideEffects": false, and writes nothing', async () => {
    const root = encoreService(false);
    const result = await generate(root);
    expect(result.errors.map((error) => `${error.code} ${error.file}`)).toEqual([
      "service_side_effects_dropped package.json",
    ]);
    expect(result.errors[0]?.fix).toContain('delete "sideEffects" from package.json');
    expect(existsSync(join(root, "stackra-encore"))).toBe(false);
  });

  it("writes the Encore files of a service without the field, or with it true, into its engine root", async () => {
    for (const sideEffects of [undefined, true]) {
      const root = encoreService(sideEffects);
      const result = await generate(root, { engine: engineOf(root) });
      expect(result.errors).toEqual([]);
      expect(result.changed.some((path) => path.startsWith("stackra-encore/ledger/"))).toBe(true);
      expect(existsSync(join(engineOf(root), "stackra-encore/ledger/encore.service.ts"))).toBe(
        true,
      );
      expect(existsSync(join(root, "stackra-encore"))).toBe(false);
    }
  });
});

describe("generate's engine tree outside the member (ADR 0091, amendment of 2026-12-09)", () => {
  it("writes no engine file anywhere without an engine root, and none ever into the member", async () => {
    const root = encoreService(undefined);
    const result = await generate(root);
    expect(result.errors).toEqual([]);
    expect(result.changed.some((path) => path.includes("stackra-encore"))).toBe(false);
    expect(result.changed).not.toContain("encore.app");
    for (const path of ["stackra-encore", "encore.app", ".stackra/vitest.wiring.config.ts"])
      expect(existsSync(join(root, path)), path).toBe(false);
    expect((await generate(root, { check: true })).changed).toEqual([]);
  });

  it("links the member into the engine root and writes the engine files there, changing nothing twice", async () => {
    const root = encoreService(undefined);
    const engine = engineOf(root);
    expect((await generate(root, { engine })).errors).toEqual([]);
    expect(JSON.parse(readFileSync(join(engine, "encore.app"), "utf8"))).toMatchObject({
      lang: "typescript",
    });
    for (const name of ["package.json", "stackra.config.ts"])
      expect(lstatSync(join(engine, name)).isSymbolicLink(), name).toBe(true);
    expect(readlinkSync(join(engine, "stackra.config.ts"))).toBe(join(root, "stackra.config.ts"));
    expect((await generate(root, { engine })).changed).toEqual([]);
    // The engine's own folders in its root are kept by a later run.
    mkdirSync(join(engine, ".encore"));
    expect((await generate(root, { engine })).changed).toEqual([]);
    expect(existsSync(join(engine, ".encore"))).toBe(true);
  });

  it("refuses an older Stackra's engine output in the member under --check, and deletes gen's own on a write", async () => {
    const root = encoreService(undefined);
    const header = `// ${GENERATED_NOTICE}\n`;
    const legacy: Record<string, string> = {
      "encore.app": '{ "id": "", "lang": "typescript" }\n',
      "stackra-encore/ledger/api.ts": `${header}export const api = 1;\n`,
      "stackra-encore/ledger/migrations/0001_ledger_0001_create.up.sql": "create table x ();\n",
      ".stackra/vitest.wiring.config.ts": `${header}export default {};\n`,
    };
    for (const [path, content] of Object.entries(legacy)) {
      mkdirSync(dirname(join(root, path)), { recursive: true });
      writeFileSync(join(root, path), content);
    }
    const check = await generate(root, { check: true });
    expect(check.errors.map((error) => error.code)).toEqual(["engine_output_in_member"]);
    for (const path of Object.keys(legacy)) expect(existsSync(join(root, path)), path).toBe(true);
    const written = await generate(root);
    expect(written.errors).toEqual([]);
    expect(written.changed).toEqual(expect.arrayContaining(Object.keys(legacy)));
    for (const path of Object.keys(legacy)) expect(existsSync(join(root, path)), path).toBe(false);
    expect(existsSync(join(root, "stackra-encore"))).toBe(false);
    expect((await generate(root, { check: true })).errors).toEqual([]);
  });

  it("keeps and names a file in the member's old engine folder that gen did not write", async () => {
    const root = encoreService(undefined);
    mkdirSync(join(root, "stackra-encore/ledger"), { recursive: true });
    writeFileSync(join(root, "stackra-encore/ledger/mine.ts"), "export const mine = 1;\n");
    const result = await generate(root);
    expect(result.errors).toEqual([]);
    expect(result.warnings?.map((warning) => [warning.code, warning.file])).toEqual(
      expect.arrayContaining([["generated_folder_authored_file", "stackra-encore/ledger/mine.ts"]]),
    );
    expect(existsSync(join(root, "stackra-encore/ledger/mine.ts"))).toBe(true);
  });
});

/**
 * A fake `@stackra/database` whose `compileMigration` turns each `schema.create(table)` into one schema-qualified
 * statement with an inverse, so a step compiles to an `.up.sql` and a `.down.sql`.
 */
const SCHEMA_DATABASE: Readonly<Record<string, string>> = {
  "node_modules/@stackra/database/package.json": JSON.stringify({
    name: "@stackra/database",
    type: "module",
    types: "./index.d.ts",
    exports: { ".": { types: "./index.d.ts", default: "./index.js" } },
  }),
  "node_modules/@stackra/database/index.d.ts": [
    "export interface SchemaBuilder { create(table: string): void }",
    "export declare abstract class Migration { abstract up(schema: SchemaBuilder): void }",
    "",
  ].join("\n"),
  "node_modules/@stackra/database/index.js": [
    "export class Macro {}",
    "export class Migration {}",
    "export const compileMigration = (type, options) => {",
    "  const tables = [];",
    "  new type().up({ create: (table) => tables.push(table) });",
    "  return {",
    "    after: [],",
    "    steps: tables.map((table) => ({",
    '      sql: [`create table "${options.schema}"."${table}" ("id" text primary key)`],',
    "      transactional: true,",
    '      inverse: [`drop table "${options.schema}"."${table}"`],',
    "    })),",
    "  };",
    "};",
    "",
  ].join("\n"),
};

/** A migration file whose one class, `<className>Migration`, creates `table`. */
const classMigrationSource = (className: string, table: string): string =>
  [
    'import { Migration, type SchemaBuilder } from "@stackra/database";',
    "",
    `export class ${className}Migration extends Migration {`,
    "  up(schema: SchemaBuilder): void {",
    `    schema.create(${JSON.stringify(table)});`,
    "  }",
    "}",
    "",
  ].join("\n");

/**
 * A v3 service with one migration, so a full run writes the compiled stream and its Encore copy (the root runway's
 * engine block is gone since 0.34.0; a v3 service gets its Encore output without one).
 */
function migratedService(first = classMigrationSource("CreateOrders", "orders")): string {
  const root = writeFixtureMember("orders", {
    "stackra.config.ts":
      'import { defineService } from "@stackra/contracts";\n\nexport default defineService({});\n',
    ...SCHEMA_DATABASE,
    "src/modules/orders/database/migrations/0001-create-orders.migration.ts": first,
  });
  writeFileSync(join(dirname(root), "pnpm-workspace.yaml"), "packages:\n  - orders\n");
  return root;
}

/** The compiled stream of the fixture service, and its engine copy (in the engine root, never committed). */
const UP = ".stackra/migrations/0001_orders_0001_create_orders.up.sql";
const DOWN = ".stackra/migrations/0001_orders_0001_create_orders.down.sql";
const ENCORE_UP = "stackra-encore/orders/migrations/0001_orders_0001_create_orders.up.sql";

describe("generate's committed compiled migrations (STA-2788)", () => {
  it("writes the compiled stream and its engine copy, then a check finds nothing to change", async () => {
    const root = migratedService();
    const engine = engineOf(root);
    const first = await generate(root, { engine });
    expect(first.errors).toEqual([]);
    expect(first.changed).toEqual(expect.arrayContaining([UP, DOWN, ENCORE_UP]));
    expect(readFileSync(join(root, UP), "utf8")).toContain(
      'create table "orders"."orders" ("id" text primary key);',
    );
    // The engine copy is derived from the committed stream, in the engine root only.
    expect(readFileSync(join(engine, ENCORE_UP), "utf8")).toBe(
      readFileSync(join(root, UP), "utf8"),
    );
    expect(existsSync(join(root, ENCORE_UP))).toBe(false);
    // Deterministic: a second run and a check change nothing.
    expect((await generate(root, { engine })).changed).toEqual([]);
    expect((await generate(root, { check: true })).changed).toEqual([]);
  });

  it("fails a check when the committed SQL was edited by hand, and writes nothing", async () => {
    const root = migratedService();
    expect((await generate(root)).errors).toEqual([]);
    // A hand edit to the committed SQL (what a deploy would apply).
    writeFileSync(join(root, UP), "drop table orders;\n");
    const check = await generate(root, { check: true });
    expect(check.errors).toEqual([]);
    expect(check.changed).toEqual(expect.arrayContaining([UP]));
    expect(readFileSync(join(root, UP), "utf8")).toBe("drop table orders;\n");
  });

  it("fails a check when the sources changed and the committed SQL did not catch up", async () => {
    // The committed tree: SQL compiled from the earlier source.
    const before = migratedService();
    expect((await generate(before)).errors).toEqual([]);
    // The same service after its migration changed (a fresh member: Node caches an imported migration by path).
    const root = migratedService(classMigrationSource("CreateOrders", "purchases"));
    expect((await generate(root)).errors).toEqual([]);
    for (const path of [UP, DOWN])
      writeFileSync(join(root, path), readFileSync(join(before, path), "utf8"));
    expect([...(await generate(root, { check: true })).changed].toSorted()).toEqual(
      [UP, DOWN].toSorted(),
    );
  });

  it("fails a check when a compiled migration is not committed, unlike gitignored output (STA-1742)", async () => {
    const root = migratedService();
    expect((await generate(root)).errors).toEqual([]);
    rmSync(join(root, UP));
    rmSync(join(root, ".stackra/gen"), { recursive: true, force: true });
    const check = await generate(root, { check: true });
    expect([...check.changed]).toEqual([UP]);
  });

  // A locked migration cannot be removed (STA-2160), so the leftovers are planted: a compiled file and its engine copy
  // that no migration produces any more, as a renumbering before the lock left them.
  it("reports, then deletes, a compiled file and its engine copy that no migration produces", async () => {
    const root = migratedService();
    const engine = engineOf(root);
    expect((await generate(root, { engine })).errors).toEqual([]);
    const stale = ".stackra/migrations/0002_orders_0002_create_refunds.up.sql";
    const staleCopy = "stackra-encore/orders/migrations/0002_orders_0002_create_refunds.up.sql";
    writeFileSync(join(root, stale), 'create table "orders"."refunds" ();\n');
    writeFileSync(join(engine, staleCopy), 'create table "orders"."refunds" ();\n');
    expect((await generate(root, { check: true })).changed).toEqual([stale]);
    expect(existsSync(join(root, stale))).toBe(true);
    expect((await generate(root, { engine })).changed).toEqual(
      expect.arrayContaining([stale, staleCopy]),
    );
    expect(existsSync(join(root, stale))).toBe(false);
    expect(existsSync(join(engine, staleCopy))).toBe(false);
  });

  it("writes nothing on a second `stackra gen`: a manifests pass, then a full run, twice (R18)", async () => {
    const root = migratedService();
    const engine = engineOf(root);
    // The first `stackra gen`: pass 1 writes the manifest, pass 2 the rest.
    expect((await generate(root, { pass: "manifests", engine })).errors).toEqual([]);
    expect((await generate(root, { engine })).changed).toEqual(
      expect.arrayContaining([UP, DOWN, ENCORE_UP]),
    );
    // The second one: neither pass deletes or rewrites a compiled migration, nor anything else.
    const manifests = await generate(root, { pass: "manifests", engine });
    expect(manifests.errors).toEqual([]);
    expect(manifests.changed).toEqual([]);
    expect((await generate(root, { engine })).changed).toEqual([]);
    for (const path of [UP, DOWN]) expect(existsSync(join(root, path)), path).toBe(true);
    expect(existsSync(join(engine, ENCORE_UP))).toBe(true);
  });

  it("leaves the committed migrations alone in a manifests pass, which compiles none", async () => {
    const root = migratedService();
    expect((await generate(root)).errors).toEqual([]);
    const manifests = await generate(root, { pass: "manifests" });
    expect(manifests.changed).not.toContain(UP);
    expect(existsSync(join(root, UP))).toBe(true);
  });
});

/**
 * A package with one migration of its own, compiled by the schema-qualifying fake database, declaring
 * `@stackra/database` as a package with migrations does (its generated migrations check imports it).
 */
function migratedPackage(): string {
  const root = writeFixtureMember("ledger", {
    ...SCHEMA_DATABASE,
    "src/node/database/migrations/0001-create-entries.migration.ts": classMigrationSource(
      "CreateEntries",
      "entries",
    ),
  });
  const path = join(root, "package.json");
  const pkg = JSON.parse(readFileSync(path, "utf8")) as { dependencies: Record<string, string> };
  writeFileSync(
    path,
    JSON.stringify({
      ...pkg,
      dependencies: { ...pkg.dependencies, "@stackra/database": "workspace:*" },
    }),
  );
  return root;
}

/** The committed SQL of the fixture package's one migration. */
const PACKAGE_UP = "src/node/database/compiled-migrations/ledger_0001_create_entries.up.sql";
const PACKAGE_DOWN = "src/node/database/compiled-migrations/ledger_0001_create_entries.down.sql";

describe("generate's committed package migrations (STA-2788)", () => {
  it("writes the package's committed SQL beside its test stream, then a check finds nothing to change", async () => {
    const root = migratedPackage();
    const first = await generate(root);
    expect(first.errors).toEqual([]);
    expect(first.changed).toEqual(expect.arrayContaining([PACKAGE_UP, PACKAGE_DOWN]));
    expect(readFileSync(join(root, PACKAGE_UP), "utf8")).toContain(
      'create table "ledger"."entries" ("id" text primary key);',
    );
    // The test stream stays gen's scratch, with the same step under its sequence number.
    expect(
      readFileSync(
        join(root, ".stackra/tests/migrations/0001_ledger_0001_create_entries.up.sql"),
        "utf8",
      ),
    ).toContain('create table "ledger"."entries"');
    expect((await generate(root)).changed).toEqual([]);
    expect((await generate(root, { check: true })).changed).toEqual([]);
  });

  it("fails a check on committed SQL that drifted, is missing or is left over, and a write run repairs it", async () => {
    const root = migratedPackage();
    expect((await generate(root)).errors).toEqual([]);
    writeFileSync(join(root, PACKAGE_UP), "drop table entries;\n");
    rmSync(join(root, PACKAGE_DOWN));
    const leftover = "src/node/database/compiled-migrations/ledger_0002_gone.up.sql";
    writeFileSync(join(root, leftover), "select 1;\n");
    expect([...(await generate(root, { check: true })).changed].toSorted()).toEqual(
      [PACKAGE_UP, PACKAGE_DOWN, leftover].toSorted(),
    );
    expect(readFileSync(join(root, PACKAGE_UP), "utf8")).toBe("drop table entries;\n");
    expect([...(await generate(root)).changed].toSorted()).toEqual(
      [PACKAGE_UP, PACKAGE_DOWN, leftover].toSorted(),
    );
    expect(existsSync(join(root, leftover))).toBe(false);
    expect((await generate(root, { check: true })).changed).toEqual([]);
  });

  it("removes the committed SQL once the package's last migration is gone", async () => {
    const root = migratedPackage();
    expect((await generate(root)).errors).toEqual([]);
    rmSync(join(root, "src/node/database/migrations"), { recursive: true });
    expect((await generate(root, { check: true })).changed).toEqual(
      expect.arrayContaining([PACKAGE_UP, PACKAGE_DOWN]),
    );
    expect((await generate(root)).errors).toEqual([]);
    expect(existsSync(join(root, PACKAGE_UP))).toBe(false);
  });
});
