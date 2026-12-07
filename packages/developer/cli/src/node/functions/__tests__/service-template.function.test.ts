/**
 * Stackra file contract:
 * Purpose: unit tests of `serviceTemplate`: the file list of a plain service (no authored root module, the
 *          `createTestingModule` test of the one gen writes, no tool config, no `test:int`, `encore.dev` pinned, no
 *          `"sideEffects": false`) and of a `--data` one (the example module with model, migration, unit
 *          and `.int` tests, the database test peers, `@stackra/testing` and `test:int`), and `--summary` landing in
 *          `stackra.summary` only when given, a tsconfig whose `paths` mirror the imports for Encore (STA-2794),
 *          and a runway.yaml header any product can keep. The member runway is
 *          held byte for byte to `fixtures/service-runway.fixture.yaml`, the minimal file the template ships at
 *          `services/example/runway.yaml` (A55): the editor schema line, `version`, `environments: {}` and a
 *          commented example, with no empty `requires` or `secrets`. A change to what `stackra new service` writes
 *          fails here until the fixture, and the template's copy, change with it. No generated file names an owner
 *          team in its header (A37): the house header has no `Owner:` field. The module test asserts what holds with
 *          and without feature modules, and the `--data` example module passes the doc-standard rule an app's own
 *          `stackra check` runs (R3 of the 0.34.0 CLI test matrix).
 * Boundary: test only; pure, apart from reading the fixture file beside it.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0294 (rule R12); ADR 0295 (no authored tool config); STA-1819;
 *                     STA-2859.
 */
import { readFileSync } from "node:fs";

import { describe, expect, it } from "@stackra/testing";

import { checkDocFile, checkEncoreService, stripJsonc } from "@stackra/repo-checks/node";

import { ENCORE_VERSION } from "#node/constants/encore-version.constant";
import { serviceTemplate } from "#node/functions/service-template.function";

const OPTIONS = {
  name: "demo",
  pascal: "Demo",
  description: "Demo.",
  area: "App",
  packageName: "@figentra/service-demo",
  stackraVersion: "workspace:*",
};

const paths = (data: boolean) => serviceTemplate({ ...OPTIONS, data }).map((file) => file.path);

const content = (data: boolean, path: string): string =>
  serviceTemplate({ ...OPTIONS, data }).find((file) => file.path === path)?.content ?? "";

/** The member runway the template ships, with the template's own package name (read once). */
const RUNWAY_FIXTURE = readFileSync(
  new URL("./fixtures/service-runway.fixture.yaml", import.meta.url),
  "utf8",
);

const manifest = (data: boolean) =>
  JSON.parse(content(data, "package.json")) as {
    scripts: Record<string, string>;
    dependencies: Record<string, string>;
    devDependencies: Record<string, string>;
    stackra: Record<string, unknown>;
  };

describe("serviceTemplate", () => {
  it("writes the member files and the test of the root module gen writes, and no empty root module", () => {
    expect(paths(false)).toEqual([
      "package.json",
      "tsconfig.json",
      "turbo.jsonc",
      "stackra.config.ts",
      "runway.yaml",
      "assets/.gitkeep",
      ".gitignore",
      "src/__tests__/demo.module.test.ts",
      "README.md",
      "AGENTS.md",
      "CHANGELOG.md",
    ]);
    const test = content(false, "src/__tests__/demo.module.test.ts");
    expect(test).toContain('from "@stackra/container/testing"');
    expect(test).toContain('import { DemoModule } from "#stackra/module";');
    expect(test).toContain("await createTestingModule(DemoModule).compile()");
  });

  // With a feature module (`--data`'s notes, or `stackra new module`), gen's wiring lists the feature modules, not the
  // root class, so `app.modules` never holds `DemoModule` there; the test asserts what holds either way.
  it("writes a module test that holds with and without feature modules", () => {
    for (const data of [false, true]) {
      const test = content(data, "src/__tests__/demo.module.test.ts");
      expect(test).toContain("expect(app.modules.length).toBeGreaterThan(0);");
      expect(test).not.toContain("record.type === DemoModule");
    }
  });

  it("writes an example module whose sources pass the doc-standard rule of the created app", () => {
    const sources = serviceTemplate({ ...OPTIONS, data: true }).filter(
      (file) => file.path.startsWith("src/modules/") && !file.path.includes("__tests__"),
    );
    expect(sources.length).toBeGreaterThan(0);
    for (const file of sources) expect(checkDocFile(file.path, file.content)).toEqual([]);
  });

  it("writes a runway.yaml whose header names no one organisation's secret repository", () => {
    const runway = content(false, "runway.yaml");
    expect(runway).toContain("from your secret store through runway (ADR 0173, ADR 0525)");
    expect(runway).not.toMatch(/figentra\/secrets/);
  });

  // The owner's rule for a member runway (2026-12-04): "no default values or preset! empty!". Only what the
  // schema requires is written; the rest is a comment, so the file states nothing a default already gives.
  it("writes the minimal member runway the template ships, byte for byte", () => {
    const runway = serviceTemplate({
      ...OPTIONS,
      packageName: "@figentra/acme-service-example",
    }).find((file) => file.path === "runway.yaml")?.content;
    expect(runway).toBe(RUNWAY_FIXTURE);
  });

  it("writes no empty requires or secrets key, and an editor schema line two folders up", () => {
    const runway = content(false, "runway.yaml");
    const keys = runway.split("\n").filter((line) => /^[a-z$]/i.test(line));
    expect(keys).toEqual(["version: 3", "environments: {}"]);
    // `stackra new service` writes `services/<name>/runway.yaml`, so the root's node_modules is two folders up.
    expect(runway.split("\n")[0]).toBe(
      "# yaml-language-server: $schema=../../node_modules/@stackra/runway/schema/service.json",
    );
  });

  it("names no owner team in any generated file's header (A37)", () => {
    for (const data of [false, true])
      for (const file of serviceTemplate({ ...OPTIONS, data }))
        expect(file.content, file.path).not.toMatch(/Owner: release-operations/);
    // The secrets marker of the house header stays on the two config files that carried it.
    for (const path of ["tsconfig.json", "turbo.jsonc"])
      expect(content(false, path)).toContain("// Secrets: forbidden");
  });

  it("ignores every line encore run would append to the member .gitignore (STA-2794)", () => {
    // `encore run` appends each of these that the app root's .gitignore lacks (Encore 1.58.8, daemon updateGitIgnore).
    const lines = content(false, ".gitignore").split("\n");
    for (const line of ["encore.gen.go", "encore.gen.cue", "/.encore", "/encore.gen"])
      expect(lines).toContain(line);
  });

  it("pins encore.dev literally and never declares sideEffects false (STA-2794)", () => {
    const pkg = manifest(false) as ReturnType<typeof manifest> & { sideEffects?: unknown };
    expect(pkg.dependencies["encore.dev"]).toBe(ENCORE_VERSION);
    expect(pkg.sideEffects).toBeUndefined();
    const pinned = serviceTemplate({ ...OPTIONS, encoreVersion: "1.60.0" }).find(
      (file) => file.path === "package.json",
    )?.content;
    expect(JSON.parse(pinned ?? "{}")).toMatchObject({ dependencies: { "encore.dev": "1.60.0" } });
  });

  it("joins the coverage gate: a test:coverage script and the v8 provider (ADR 0182 decision 2)", () => {
    for (const data of [false, true]) {
      expect(manifest(data).scripts["test:coverage"]).toBe("stackra test --coverage");
      expect(manifest(data).devDependencies["@vitest/coverage-v8"]).toBe("catalog:quality");
    }
  });

  it("writes no tool config and no test:int without --data", () => {
    expect(paths(false).filter((path) => /(vitest|tsdown)[^/]*config/.test(path))).toEqual([]);
    expect(manifest(false).scripts["test:int"]).toBeUndefined();
    expect(manifest(false).devDependencies["testcontainers"]).toBeUndefined();
  });

  it("adds the example module, the test peers and test:int with --data", () => {
    expect(paths(true)).toEqual(
      expect.arrayContaining([
        "src/modules/notes/models/note.model.ts",
        "src/modules/notes/database/migrations/0001-create-notes.migration.ts",
        "src/modules/notes/database/migrations/__tests__/0001-create-notes.migration.test.ts",
        "src/modules/notes/database/migrations/__tests__/0001-create-notes.migration.int.test.ts",
      ]),
    );
    expect(paths(true).filter((path) => /(vitest|tsdown)[^/]*config/.test(path))).toEqual([]);
    const pkg = manifest(true);
    expect(pkg.scripts["test:int"]).toBe("stackra test --tier int");
    expect(Object.keys(pkg.devDependencies)).toEqual(
      expect.arrayContaining([
        "@electric-sql/pglite",
        "@electric-sql/pglite-pgvector",
        "@mikro-orm/pglite",
        "@faker-js/faker",
        "@stackra/testing",
        "testcontainers",
      ]),
    );
    expect(Object.keys(pkg.dependencies)).toEqual(
      expect.arrayContaining([
        "@stackra/console",
        "@stackra/database",
        "@stackra/model",
        "@stackra/validation",
        "zod",
      ]),
    );
  });

  it("writes a tsconfig whose paths mirror its imports, so Encore can parse the service (STA-2794)", () => {
    const tsconfig = JSON.parse(stripJsonc(content(false, "tsconfig.json"))) as {
      extends: string;
      compilerOptions: { paths: Record<string, string[]> };
    };
    expect(tsconfig.extends).toBe("@stackra/typescript-config/service");
    expect(tsconfig.compilerOptions.paths["#modules/*"]).toEqual(["./src/modules/*"]);
    const pkg = JSON.parse(content(false, "package.json")) as Parameters<
      typeof checkEncoreService
    >[0]["pkg"];
    // `encore.dev` is not the template's to pin here, so only the tsconfig findings count
    expect(
      checkEncoreService({ pkg, tsconfig, catalogEncore: undefined }).filter((finding) =>
        finding.startsWith("tsconfig.json"),
      ),
    ).toEqual([]);
  });

  it("takes the summary only when given", () => {
    expect(manifest(false).stackra["summary"]).toBeUndefined();
    const summary = serviceTemplate({ ...OPTIONS, summary: "Reach for it." }).find(
      (file) => file.path === "package.json",
    )?.content;
    expect(JSON.parse(summary ?? "{}")).toMatchObject({ stackra: { summary: "Reach for it." } });
  });
});
