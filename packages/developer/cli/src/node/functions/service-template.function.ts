/**
 * Stackra file contract:
 * Purpose: `serviceTemplate(options)`, the files of a new service member (`options.packageName`: `@figentra/service-
 *          <name>`, `@figentra/<product>-service-<name>` or `@<scope>/service-<name>`) in the shape of stackra/template's
 *          services: package.json (the `#src`, `#modules`, `#config`, `#contracts`, `#assets` and `#stackra` imports,
 *          the `./assets/*` export, `@stackra/app` and `@stackra/container` for the generated server entry and
 *          Encore app, the other `@stackra/*` at `options.stackraVersion`, scripts that call `stackra <task>`),
 *          tsconfig.json (the `service` preset and the Encore `paths` of its imports, `encoreTsconfig`),
 *          turbo.jsonc, `stackra.config.ts` with one `defineService({ area })`,
 *          `runway.yaml` (the editor schema line, `version: 3`, `environments: {}` and a commented example; nothing
 *          defaulted into it, A55), `assets/.gitkeep`, README.md, AGENTS.md and CHANGELOG.md,
 *          the root module `src/<name>.module.ts` and its one passing test (`createTestingModule`). With `data`: the
 *          database test peers, `@stackra/testing`, `test:int`, and one example module `src/modules/notes/` (a model,
 *          its migration, a unit test on PGlite and one `.int.test.ts`). No `main.ts`, Encore file or tool config:
 *          gen derives and writes them, the vitest configs (unit and int) included.
 * Boundary: pure; returns text and writes nothing. The area is the author's choice, passed in, never defaulted.
 *           Every `src/` file is create-only: `NEW_COMMAND` skips them under `--over`, so modules, the root module and
 *           tests are never touched. No generated header names an owner team (A37): the house header has no
 *           `Owner:` field; the `Secrets: forbidden` marker stays.
 * Runtime: node
 * Governing contract: ADR 0294 (rule R12); ADR 0295 (decisions 1, 5 and 9); ADR 0296 (decision 1: runway v3); ADR
 *                     0305 (rule 15); ADR 0091 and 0124 (Encore is generated); ADR 0282 (consequences); ADR 0349
 *                     (decision 2: product package names); STA-1210.
 */
import { npmMetadataFor, turboTagsFor } from "@stackra/repo-checks/node";

import { encoreTsconfig } from "#node/encore/functions/encore-tsconfig.function";
import { serviceExampleModule } from "#node/functions/service-example-module.function";
import type { TemplateFile } from "#node/types/template-file.type";
import type { TemplateOptions } from "#node/types/template-options.type";

/** The `imports` patterns of one alias folder. */
function aliasOf(folder: string): readonly string[] {
  return [`./${folder}/*`, `./${folder}/*.ts`, `./${folder}/*.tsx`, `./${folder}/*/index.ts`];
}

/** The root module, `src/<name>.module.ts`: states nothing yet, so gen derives the wiring. */
function rootModule({ name, pascal, packageName }: TemplateOptions): string {
  return [
    "/**",
    " * Stackra file contract:",
    ` * Purpose: the root module of ${packageName}. Gen finds it by name, writes the runtime entry that boots it`,
    " *          (`.stackra/entry/server.ts`) and the wiring of the feature modules under `src/modules/`.",
    " * Boundary: states nothing gen can derive; no providers, no handlers.",
    " * Runtime: node",
    " * Governing contract: ADR 0294 (rule R12, decision 16); ADR 0295 (decision 7); ADR 0305 (rule 15).",
    " */",
    'import { Module } from "@stackra/container";',
    "",
    `/** The root module of the ${name} service. */`,
    `export class ${pascal}Module extends Module({}) {}`,
    "",
  ].join("\n");
}

/** The test of the root module: it compiles under `createTestingModule`. */
function rootModuleTest({ name, pascal, packageName }: TemplateOptions): string {
  return [
    "/**",
    " * Stackra file contract:",
    ` * Purpose: proves the root module of ${packageName} compiles under \`createTestingModule\`.`,
    " * Boundary: unit tier; boots the module with the wiring gen registers in `.stackra/vitest.setup.ts`.",
    " * Runtime: node (vitest)",
    " * Governing contract: ADR 0022 (test placement); ADR 0263 (decision 12: testing modules).",
    " */",
    'import { createTestingModule } from "@stackra/container/testing";',
    'import { describe, expect, it } from "vitest";',
    "",
    `import { ${pascal}Module } from "#src/${name}.module";`,
    "",
    `describe(${pascal}Module, () => {`,
    '  it("compiles", async () => {',
    `    const app = await createTestingModule(${pascal}Module).compile();`,
    `    expect(app.modules.some((record) => record.type === ${pascal}Module)).toBe(true);`,
    "    await app.close();",
    "  });",
    "});",
    "",
  ].join("\n");
}

/**
 * The member `runway.yaml` of a new service: the owner's minimal form (2026-12-04, "no default values or preset!
 * empty!", plan item A55). It writes only what the service schema requires, `version` and `environments: {}`, and
 * leaves every other key to the root runway's defaults and to what gen derives; `requires: {}` and `secrets: []`
 * were noise, since every reader treats an absent key as empty. The first line is the editor's schema: the copy
 * `@stackra/runway` ships, two folders up because the file is `services/<name>/runway.yaml`, so it matches the
 * installed version and works offline. The example stays a comment, so the file states no value by default.
 * The template's `services/example/runway.yaml` is this text for its own package name; the test holds both to
 * one fixture.
 *
 * @param packageName - the member's npm name, named in the Purpose line.
 * @example
 * memberRunway("@acme/service-orders").split("\n")[0];
 * // "# yaml-language-server: $schema=../../node_modules/@stackra/runway/schema/service.json"
 */
function memberRunway(packageName: string): string {
  return [
    "# yaml-language-server: $schema=../../node_modules/@stackra/runway/schema/service.json",
    "# Stackra file contract:",
    `# Purpose: what ${packageName} needs at runtime beyond what gen derives and`,
    "#          what the root runway's defaults give every service (runway v3, ADR 0296).",
    "# Boundary: only what this service needs beyond those defaults: a dedicated resource with its",
    "#           reason, secret NAMES and per-environment sizes. Never a secret value: values come",
    "#           from your secret store through runway (ADR 0173, ADR 0525).",
    "# Runtime: node (`stackra validate`, `stackra gen` and the runway commands read it)",
    "# Governing contract: ADR 0296 (decision 1).",
    "",
    "# The runway file format; Stackra reads only format 3.",
    "version: 3",
    "# The one key the schema requires, even when it is empty.",
    "environments: {}",
    "",
    "# Everything not written here comes from the root runway's defaults and from what `stackra gen`",
    "# derives: every service gets its Postgres database without an entry, for example. When this",
    "# service needs more, add only that. An example: a dedicated cache with its reason, one secret",
    "# (its name only, never its value) and bigger production sizes. `stackra validate` refuses a",
    "# `valkey` requirement unless some environment's `config.cache.driver` is `valkey`.",
    "#",
    "# requires:",
    "#   cache:",
    "#     engine: valkey",
    "#     dedicated: true",
    "#     reason: price snapshots need their own eviction policy",
    "# secrets:",
    "#   - PRICING_API_KEY",
    "# environments:",
    "#   production:",
    "#     database:",
    "#       poolBudget: 40",
    "#       extensions: [pg_trgm]",
    "#     cache:",
    "#       memoryMb: 2048",
    "#       eviction: allkeys-lru",
    "",
  ].join("\n");
}

/**
 * The files of a new service.
 *
 * @param options - the checked name, description, package name, `@stackra/*` version form and area.
 * @example
 * serviceTemplate({ name: "orders", pascal: "Orders", description: "Orders.", area: "App",
 *   packageName: "@figentra/commerce-service-orders", stackraVersion: "catalog:stackra" });
 */
export function serviceTemplate(options: TemplateOptions): readonly TemplateFile[] {
  const { name, description, packageName, stackraVersion } = options;
  const data = options.data === true;
  const area = options.area ?? "";
  const tasks = ["dev", "build", "typecheck", "lint", "test"];
  const { repository, homepage, bugs, author, engines } = npmMetadataFor(`services/${name}`);
  // Only the Stackra repository itself depends on `workspace:*`; a product service links nothing of ours.
  const inStackra = stackraVersion === "workspace:*";
  const stackra = {
    kind: "package",
    tier: "service",
    runtimes: ["node"],
    ...(options.summary !== undefined && { summary: options.summary }),
  };
  const packageJson = {
    name: packageName,
    version: "0.0.0",
    private: true,
    description,
    keywords: ["stackra"],
    ...(inStackra && { homepage, bugs }),
    license: "UNLICENSED",
    ...(inStackra && { author, repository }),
    type: "module",
    sideEffects: false,
    imports: {
      "#src/*": aliasOf("src"),
      "#config/*": aliasOf("src/config"),
      "#contracts/*": aliasOf("src/contracts"),
      "#modules/*": aliasOf("src/modules"),
      "#assets/*": "./assets/*",
      "#stackra/*": aliasOf(".stackra/gen"),
    },
    exports: { "./assets/*": "./assets/*" },
    scripts: {
      ...Object.fromEntries(tasks.map((task) => [task, `stackra ${task}`])),
      ...(data && { "test:int": "stackra test --tier int" }),
      format: "oxfmt --write .",
      "format:check": "oxfmt --check .",
      clean: "rm -rf dist coverage .turbo .stackra",
    },
    // Gen refuses an undeclared generated dependency: the server entry (`.stackra/entry/server.ts`) imports
    // `@stackra/app` and the Encore app (`stackra-encore/<member>/http.ts`) imports `@stackra/container`.
    dependencies: {
      "@stackra/app": stackraVersion,
      "@stackra/container": stackraVersion,
      "@stackra/contracts": stackraVersion,
      ...(data && {
        "@stackra/database": stackraVersion,
        "@stackra/model": stackraVersion,
        "@stackra/validation": stackraVersion,
      }),
    },
    devDependencies: {
      "@stackra/cli": stackraVersion,
      "@stackra/tsdown-config": stackraVersion,
      "@stackra/typescript-config": stackraVersion,
      "@stackra/vitest-config": stackraVersion,
      "@types/node": "catalog:",
      oxfmt: "catalog:quality",
      oxlint: "catalog:quality",
      tsdown: "catalog:build",
      typescript: "catalog:build",
      vitest: "catalog:quality",
      // The database testing entry loads these on first use (optional peers of @stackra/database, ADR 0269).
      ...(data && {
        "@electric-sql/pglite": "catalog:",
        "@electric-sql/pglite-pgvector": "catalog:",
        "@faker-js/faker": "catalog:",
        "@mikro-orm/pglite": "catalog:",
        "@stackra/events": stackraVersion,
        "@stackra/testing": stackraVersion,
        "@testcontainers/postgresql": "catalog:",
        testcontainers: "catalog:",
      }),
    },
    engines,
    stackra,
  };
  return [
    { path: "package.json", content: `${JSON.stringify(packageJson, null, 2)}\n` },
    {
      path: "tsconfig.json",
      content: encoreTsconfig(
        [
          "// TypeScript project for this member: extends exactly one @stackra/typescript-config preset. Its",
          "// compilerOptions hold only paths: each package.json imports key with its first target, because Encore ignores",
          "// imports and reads paths only here, never through extends (ADR 0091); `stackra encore:prepare` rewrites them.",
          "// Secrets: forbidden",
          '{ "extends": "@stackra/typescript-config/service" }',
          "",
        ].join("\n"),
        packageJson.imports,
      ),
    },
    {
      path: "turbo.jsonc",
      content: [
        "// Turborepo package configuration: extends the root turbo.jsonc and declares this member's tags.",
        "// Secrets: forbidden",
        `{ "$schema": "https://turborepo.dev/schema.json", "extends": ["//"], "tags": ${JSON.stringify(turboTagsFor(stackra))} }`,
        "",
      ].join("\n"),
    },
    {
      path: "stackra.config.ts",
      content: [
        "/**",
        " * Stackra file contract:",
        ` * Purpose: the member definition of ${packageName}: static data that gen reads from the syntax tree`,
        " *          without running it. The member key is derived from the folder name; there is no key option.",
        " * Boundary: data only; no call other than `defineService` and no environment read.",
        " * Runtime: node",
        " * Governing contract: ADR 0295 (decisions 1 and 9); ADR 0294 (rule R12); ADR 0082 (API areas).",
        " */",
        'import { ApiArea, defineService } from "@stackra/contracts";',
        "",
        "/** Read by `stackra gen` and `stackra validate`. */",
        `export default defineService({ area: ApiArea.${area} });`,
        "",
      ].join("\n"),
    },
    { path: "runway.yaml", content: memberRunway(packageName) },
    { path: "assets/.gitkeep", content: "" },
    { path: `src/${name}.module.ts`, content: rootModule(options) },
    { path: `src/__tests__/${name}.module.test.ts`, content: rootModuleTest(options) },
    ...(data ? serviceExampleModule(options) : []),
    {
      path: "README.md",
      content: [
        `# ${packageName}`,
        "",
        description,
        "",
        "A plain-TypeScript service member (`tier:service`) in the programming model v3 shape (ADR 0294, 0295). Feature",
        "modules go in `src/modules/<key>/` (imported as `#modules/<key>/...`, the rest of `src/` as `#src/...`), files",
        "under `assets/` are `#assets/...` and the `./assets/*` export. `stackra gen` writes the wiring, the server entry",
        "and the Encore app into `.stackra/`. Nobody writes `main.ts`.",
        "",
        "First run: `pnpm install`, `stackra gen`, `stackra test`.",
        ...(data
          ? [
              "",
              "`src/modules/notes/` is a model with its migration and two tests: a unit test on PGlite and an integration",
              "test (`pnpm test:int`, needs Docker). It is not tenant-owned; read the tenancy rule before the first",
              "tenant-owned table.",
            ]
          : []),
        "",
      ].join("\n"),
    },
    {
      path: "AGENTS.md",
      content: [
        `# AGENTS — ${packageName}`,
        "",
        `${description} Member at \`services/${name}\` (\`tier:service\`), in the programming model v3 shape.`,
        "",
        "## Rules that fail the build",
        "",
        "- No Encore file or import, no `main.ts`, no tool config: gen writes them into `.stackra/`.",
        "- Never import another service; use its generated client or its events.",
        "- A business value (a price, a rate, a country rule) is seed data or a setting, never code.",
        "- Versions are `catalog:<name>` or `workspace:*` only.",
        "",
        "## PII",
        "",
        "None yet. Revisit when it stores or receives user data.",
        "",
      ].join("\n"),
    },
    {
      path: "CHANGELOG.md",
      content: `# ${packageName}\n\nWritten by Changesets on release; never edited by hand.\n`,
    },
  ];
}
