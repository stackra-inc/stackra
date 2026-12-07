/**
 * Stackra file contract:
 * Purpose: `serviceTemplate(options)`, the files of a new service member (`options.packageName`: `@figentra/service-
 *          <name>`, `@figentra/<product>-service-<name>` or `@<scope>/service-<name>`) in the shape of stackra/template's
 *          services: package.json (the `#src`, `#modules`, `#config`, `#contracts`, `#schemas`, `#assets` and
 *          `#stackra` imports, the `./assets/*` export, `@stackra/app` and `@stackra/container` for the generated
 *          server entry and Encore app, every package of `SERVICE_WIRING_PACKAGES` the rest of gen's output imports
 *          (so the first `stackra gen` passes, R1 of the 0.34.0 CLI test matrix, STA-3471), the other `@stackra/*` at
 *          `options.stackraVersion`, scripts that call `stackra <task>`,
 *          `test:coverage` (`stackra test --coverage`, with `@vitest/coverage-v8`: services join the coverage gate,
 *          ADR 0182 decision 2) and `test:wiring` for the generated wiring suite, STA-2838),
 *          tsconfig.json (the `service` preset and the Encore `paths` of its imports, `encoreTsconfig`),
 *          turbo.jsonc, `stackra.config.ts` with one `defineService({ area })`,
 *          `runway.yaml` (the editor schema line, `version: 3`, `environments: {}` and a commented example; nothing
 *          defaulted into it, A55), `assets/.gitkeep`, a `.gitignore` holding the four lines `encore run` would
 *          otherwise append (so it never leaves an untracked or changed file), README.md, AGENTS.md and CHANGELOG.md,
 *          and one passing test of the root module gen writes (`#stackra/module`, booted by `createTestingModule`). No
 *          authored root module: one that states nothing gen cannot derive is refused (`empty_module`, ADR 0305 rule
 *          15). `encore.dev` is a literal version (`options.encoreVersion`, else `ENCORE_VERSION`), since gen writes an
 *          Encore service declaration for every service, and the package.json has no `"sideEffects": false`: the
 *          generated Encore files import `./database` for its side effects, which that flag lets Encore's bundler drop
 *          (STA-2794). `#schemas/*` is there because gen imports a file under `src/<folder>/` as `#<folder>/...`, and
 *          a service-level options schema lives in `src/schemas/`. With `data`: the database test peers,
 *          `@stackra/testing`, `@stackra/model`, `@stackra/validation` and zod (the schemas gen compiles),
 *          `test:int`, and one example module `src/modules/notes/` (a model,
 *          its migration, a unit test on PGlite and one `.int.test.ts`). No `main.ts`, Encore file or tool config:
 *          gen derives and writes them, the vitest configs (unit and int) included. Every file is written as the
 *          app's oxfmt would write it under the starter's config (STA-2869): dependency maps in code-point order,
 *          turbo.jsonc one member per line (`turboJsonc`), README.md and AGENTS.md prose filled to 100 columns
 *          (`fillProse`), so the app's `oxfmt --check .` passes on a new member before anyone formats it.
 * Boundary: pure; returns text and writes nothing. The area is the author's choice, passed in, never defaulted.
 *           Every `src/` file is create-only: `NEW_COMMAND` skips them under `--over`, so modules, an authored root
 *           module and tests are never touched. No generated header names an owner team (A37): the house header has
 *           no `Owner:` field; the `Secrets: forbidden` marker stays.
 * Runtime: node
 * Governing contract: ADR 0294 (rule R12); ADR 0295 (decisions 1, 5 and 9); ADR 0296 (decision 1: runway v3); ADR
 *                     0305 (rule 15); ADR 0091 and 0124 (Encore is generated); ADR 0282 (consequences); ADR 0349
 *                     (decision 2: product package names); STA-1210; STA-2794; STA-2869; STA-3462; STA-3471.
 */
import { npmMetadataFor, turboTagsFor } from "@stackra/repo-checks/node";

import { ENCORE_VERSION } from "#node/constants/encore-version.constant";
import { SERVICE_WIRING_PACKAGES } from "#node/constants/service-wiring-packages.constant";
import { encoreTsconfig } from "#node/encore/functions/encore-tsconfig.function";
import { cleanScript } from "#node/functions/clean-script.function";
import { codePointOrder } from "#node/functions/code-point-order.function";
import { fillProse } from "#node/functions/fill-prose.function";
import { serviceExampleModule } from "#node/functions/service-example-module.function";
import { sorted } from "#node/functions/sorted.function";
import { turboJsonc } from "#node/functions/turbo-jsonc.function";
import type { TemplateFile } from "#node/types/template-file.type";
import type { TemplateOptions } from "#node/types/template-options.type";

/** The `imports` patterns of one alias folder. */
function aliasOf(folder: string): readonly string[] {
  return [`./${folder}/*`, `./${folder}/*.ts`, `./${folder}/*.tsx`, `./${folder}/*/index.ts`];
}

/**
 * The test of the root module: the `<Name>Module` gen writes (`#stackra/module`, since the service authors none)
 * compiles under `createTestingModule`. `stackra test` runs gen first, so the module is on disk. It asserts that the
 * module booted something, not that the root class is one of `app.modules`: a service with no feature module boots
 * the root itself, but once `src/modules/<key>/` exists (`--data`, or `stackra new module`) the wiring lists the feature
 * modules and `app.modules` names those, so a check for the root class failed there (R3 of the 0.34.0 CLI test matrix).
 */
function rootModuleTest({ pascal, packageName }: TemplateOptions): string {
  return [
    "/**",
    " * Stackra file contract:",
    ` * Purpose: proves the root module of ${packageName}, which gen writes as \`#stackra/module\`, compiles under`,
    " *          `createTestingModule`.",
    " * Boundary: unit tier; boots the module with the wiring gen registers in `.stackra/vitest.setup.ts`. An authored",
    " *           root module (`src/<name>.module.ts`, for `exports` or `wrap`) replaces the generated one: import it",
    " *           from `#src/` then.",
    " * Runtime: node (vitest)",
    " * Governing contract: ADR 0022 (test placement); ADR 0263 (decision 12: testing modules); ADR 0305 (rule 15).",
    " */",
    'import { createTestingModule } from "@stackra/container/testing";',
    'import { describe, expect, it } from "vitest";',
    "",
    `import { ${pascal}Module } from "#stackra/module";`,
    "",
    `describe(${pascal}Module, () => {`,
    '  it("compiles", async () => {',
    `    const app = await createTestingModule(${pascal}Module).compile();`,
    "    // With feature modules it boots those (src/modules/<key>/); without, the root module itself.",
    "    expect(app.modules.length).toBeGreaterThan(0);",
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
    // No `"sideEffects": false`: the generated Encore files (`stackra-encore/<member>/*.ts`) import `./database` for
    // its side effects, which that flag lets Encore's bundler drop (gen refuses it, `encore_side_effects_dropped`).
    imports: {
      "#src/*": aliasOf("src"),
      "#config/*": aliasOf("src/config"),
      "#contracts/*": aliasOf("src/contracts"),
      "#modules/*": aliasOf("src/modules"),
      // Gen imports `src/<folder>/x.ts` as `#<folder>/x`: a service-level options schema in `src/schemas/` needs this.
      "#schemas/*": aliasOf("src/schemas"),
      "#assets/*": "./assets/*",
      "#stackra/*": aliasOf(".stackra/gen"),
    },
    exports: { "./assets/*": "./assets/*" },
    scripts: {
      ...Object.fromEntries(tasks.map((task) => [task, `stackra ${task}`])),
      "test:coverage": "stackra test --coverage",
      ...(data && { "test:int": "stackra test --tier int" }),
      // The generated wiring suite, inside the engine's test run (ADR 0182 decision 3, STA-2838).
      "test:wiring": "stackra test --tier wiring",
      format: "oxfmt --write .",
      "format:check": "oxfmt --check .",
      clean: cleanScript(["dist", "coverage", ".turbo", ".stackra"]),
    },
    // Gen refuses an undeclared generated dependency: the server entry (`.stackra/entry/server.ts`) imports
    // `@stackra/app`, the Encore app (`stackra-encore/<member>/http.ts`) imports `@stackra/container`, the Encore
    // service declaration (`stackra-encore/<member>/encore.service.ts`) imports `encore.dev`, pinned literally because
    // Encore rewrites any other spec, `catalog:` included (ADR 0091), and the wiring, the console entry and the health
    // indicators import `SERVICE_WIRING_PACKAGES`. Sorted by name in code-point order, as pnpm writes them and as
    // oxfmt's package.json sort leaves them (STA-2869).
    dependencies: Object.fromEntries(
      sorted(
        Object.entries({
          "@stackra/app": stackraVersion,
          "@stackra/container": stackraVersion,
          "@stackra/contracts": stackraVersion,
          ...Object.fromEntries(SERVICE_WIRING_PACKAGES.map((wired) => [wired, stackraVersion])),
          // With `data`: the example module's model, and the schemas gen compiles from its shapes import zod
          // (`schema_dependency_missing` without it).
          ...(data && {
            "@stackra/model": stackraVersion,
            "@stackra/validation": stackraVersion,
            zod: "catalog:",
          }),
          "encore.dev": options.encoreVersion ?? ENCORE_VERSION,
        }),
        ([left], [right]) => codePointOrder(left, right),
      ),
    ),
    // Sorted like `dependencies`: with `data` the test peers would otherwise follow `vitest`, and the app's
    // `oxfmt --check .` (which sorts dependency maps) failed on the new member (STA-2869).
    devDependencies: Object.fromEntries(
      sorted(
        Object.entries({
          "@stackra/cli": stackraVersion,
          "@stackra/tsdown-config": stackraVersion,
          "@stackra/typescript-config": stackraVersion,
          "@stackra/vitest-config": stackraVersion,
          "@types/node": "catalog:",
          "@vitest/coverage-v8": "catalog:quality",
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
            "@stackra/testing": stackraVersion,
            "@testcontainers/postgresql": "catalog:",
            testcontainers: "catalog:",
          }),
        }),
        ([left], [right]) => codePointOrder(left, right),
      ),
    ),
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
      // One member per line, as the app's oxfmt writes it: the one-line object ran past 100 columns (STA-2869).
      // In the Stackra repository (`workspace:*`) oxfmt keeps its default trailing commas in JSONC; a product app's
      // starter turns them off.
      path: "turbo.jsonc",
      content: turboJsonc(
        [
          "// Turborepo package configuration: extends the root turbo.jsonc and declares this member's tags.",
          "// Secrets: forbidden",
        ],
        turboTagsFor(stackra),
        { trailingComma: inStackra },
      ),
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
    {
      // `encore run` appends each of these lines a member's `.gitignore` lacks, writing the file when there is none;
      // with all four here it leaves the file alone, so `git status` stays clean after `stackra dev` (STA-2794).
      path: ".gitignore",
      content: [
        "# What `encore run` generates in this service (the Encore app root). Encore appends any of these lines that is",
        "# missing, so all four stay here; the rest of the generated output is ignored by the repository's .gitignore.",
        "encore.gen.go",
        "encore.gen.cue",
        "/.encore",
        "/encore.gen",
        "",
      ].join("\n"),
    },
    { path: `src/__tests__/${name}.module.test.ts`, content: rootModuleTest(options) },
    ...(data ? serviceExampleModule(options) : []),
    {
      // Every paragraph is filled to the starter's width (`proseWrap: "always"`), so the file passes the app's
      // `oxfmt --check .` as written, whatever the description's length (STA-2869).
      path: "README.md",
      content: [
        `# ${packageName}`,
        "",
        fillProse(description),
        "",
        fillProse(
          "A plain-TypeScript service member (`tier:service`) in the programming model v3 shape (ADR 0294, 0295). " +
            "Feature modules go in `src/modules/<key>/` (imported as `#modules/<key>/...`, the rest of `src/` as " +
            "`#src/...`), files under `assets/` are `#assets/...` and the `./assets/*` export. `stackra gen` writes " +
            "the wiring, the server entry and the Encore app into `.stackra/`. Nobody writes `main.ts`.",
        ),
        "",
        fillProse("First run: `pnpm install`, `stackra gen`, `stackra test`."),
        ...(data
          ? [
              "",
              fillProse(
                "`src/modules/notes/` is a model with its migration and two tests: a unit test on PGlite and an " +
                  "integration test (`pnpm test:int`, needs Docker). It is not tenant-owned; read the tenancy rule " +
                  "before the first tenant-owned table.",
              ),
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
        // Filled like the README: the description sets where this paragraph wraps (STA-2869).
        fillProse(
          `${description} Member at \`services/${name}\` (\`tier:service\`), in the programming model v3 shape.`,
        ),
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
