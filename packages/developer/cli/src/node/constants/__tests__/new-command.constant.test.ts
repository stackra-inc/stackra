/**
 * Stackra file contract:
 * Purpose: unit tests of `NEW_COMMAND`: a package under an existing category with the workspace LICENSE, a service
 *          with its API area, a seed pack with its three profile folders, the product-scoped and `--scope` names with
 *          `catalog:stackra` versions, `--over` (writes only missing files, diffs authored ones, keeps runway.yaml and
 *          CHANGELOG.md), and the refusals of an unknown kind, a bad name or scope, a missing category or area, and
 *          a folder that exists without `--over`; a template kind (`app:docs`) rendered from tools/scaffold/templates;
 *          `--dry-run` for package, service (also into a folder with no workspace, and with `--over`) and seed pack
 *          writing nothing and listing the files; a standard category's missing folder made (STA-1954, STA-2616);
 *          a package in an app states the app's licence and has a LICENSE only when the app has one (R3).
 *          A service is complete (the test of the root module gen writes, no authored root module, no tool config,
 *          `checkService` clean, `encore.dev` pinned to the workspace's reference or `ENCORE_VERSION`, no
 *          `"sideEffects": false`), `--data` adds the
 *          example module and `test:int`, `--over` never writes or diffs under `src/`, `--repo` into a folder with no
 *          workspace also writes the workspace root (and into an existing one writes none), the next line is
 *          `pnpm install && stackra gen && stackra test`, and the old `services/service` template and its kind are gone.
 *          A service written into an existing workspace adds the `catalog:` entries it names that the workspace's
 *          catalogs lack (the PGlite test peers of `--data`), keeping the file's comments and entries, and names them
 *          under "Changed:" (R2 of the 0.34.0 CLI test matrix, STA-3472). A template kind's `--port` that is no TCP
 *          port is a usage error before anything renders (F-20 of the same matrix, STA-3462). A `ui-package` is one
 *          command, all three entries by default or the ones `--entries` names, and `--help` lists it (STA-3669).
 * Boundary: test only; writes a throwaway workspace in the OS temp directory.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0282 (consequences); ADR 0294 (rule R12); ADR 0349; STA-1210;
 *                     STA-2794; STA-3462; STA-3472; STA-3669.
 */
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { checkMemberFiles, checkService, type PackageManifest } from "@stackra/repo-checks/node";
import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";

import { ENCORE_VERSION } from "#node/constants/encore-version.constant";
import { NEW_COMMAND } from "#node/constants/new-command.constant";
import { SCAFFOLD_KINDS } from "#node/scaffold/constants/scaffold-kinds.constant";
import { CliUsageError } from "#node/errors/cli-usage.error";
import { captureIo } from "#node/functions/capture-io.function";
import type { CliContext } from "#node/types/cli-context.type";

let root: string;

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "stackra-cli-"));
  writeFileSync(join(root, "pnpm-workspace.yaml"), "packages: []\n");
  writeFileSync(join(root, "LICENSE"), "MIT\n");
  mkdirSync(join(root, "packages/data"), { recursive: true });
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

const run = (positionals: readonly string[], values: CliContext["values"] = {}) => {
  const { io, output } = captureIo();
  const code = NEW_COMMAND.run({
    cwd: join(root, "packages"),
    io,
    values,
    positionals,
    rest: [],
    cli: async () => 0,
  });
  return { code, output };
};

/** The package name written at a member path. */
const nameOf = (path: string) =>
  (JSON.parse(readFileSync(join(root, path, "package.json"), "utf8")) as { name: string }).name;

/** Every file under `folder`, relative and `/`-separated. */
const filesUnder = (folder: string): string[] =>
  readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name).slice(folder.length + 1));

describe("NEW_COMMAND", () => {
  it("creates a package in the v3 shape", async () => {
    const { code, output } = run(["package", "loyalty-kit"], {
      category: "data",
      description: "Loyalty points.",
      summary: "Reach for it to reward repeat buyers.",
    });
    expect(await code).toBe(0);
    const folder = join(root, "packages/data/loyalty-kit");
    expect(output()).toContain("created packages/data/loyalty-kit");
    const pkg = JSON.parse(readFileSync(join(folder, "package.json"), "utf8")) as Record<
      string,
      unknown
    >;
    expect(pkg).toMatchObject({ name: "@stackra/loyalty-kit", description: "Loyalty points." });
    // ADR 0453 decision 11 (amendment of 2026-10-27): the npm metadata, the `stackra` field and its turbo tags.
    expect(pkg).toMatchObject({
      keywords: ["data", "stackra"],
      homepage: "https://github.com/stackra-inc/stackra/tree/main/packages/data/loyalty-kit#readme",
      author: "Figentra (https://figentra.com)",
      engines: { node: ">=24.0.0" },
      stackra: {
        kind: "package",
        tier: "lib",
        category: "data",
        runtimes: ["isomorphic"],
        summary: "Reach for it to reward repeat buyers.",
      },
    });
    expect(readFileSync(join(folder, "turbo.jsonc"), "utf8")).toContain(
      '"tags": ["tier:lib", "category:data", "runtime:isomorphic"]',
    );
    expect(readFileSync(join(folder, "stackra.config.ts"), "utf8")).toContain("definePackage({})");
    expect(readFileSync(join(folder, "LICENSE"), "utf8")).toBe("MIT\n");
    expect(existsSync(join(folder, "src/main.ts"))).toBe(false);
  });

  // R3 of the 0.34.0 CLI test matrix: in an app made with `--license UNLICENSED` (no root LICENSE) the package had no
  // LICENSE and the app's own structure rule refused it; in an MIT app it stated UNLICENSED beside an MIT LICENSE.
  it("gives a package in an app the app's licence, and a LICENSE only when the app has one", async () => {
    rmSync(join(root, "LICENSE"));
    const app = (license: string) =>
      writeFileSync(
        join(root, "package.json"),
        `${JSON.stringify({ name: "min", license, stackra: { scope: "@min" } })}\n`,
      );
    const options = { category: "data", description: "Kit.", summary: "Reach for it in tests." };

    app("UNLICENSED");
    expect(await run(["package", "kit-a"], options).code).toBe(0);
    const folder = join(root, "packages/data/kit-a");
    const pkg = JSON.parse(readFileSync(join(folder, "package.json"), "utf8")) as PackageManifest;
    expect(pkg).toMatchObject({ name: "@min/kit-a", license: "UNLICENSED" });
    expect(existsSync(join(folder, "LICENSE"))).toBe(false);
    // The structure rule the app's `stackra check` runs accepts it.
    expect(
      checkMemberFiles({
        dir: "packages/data/kit-a",
        pkg,
        files: readdirSync(folder),
        agents: readFileSync(join(folder, "AGENTS.md"), "utf8"),
        stackra: false,
      }),
    ).toEqual([]);

    app("MIT");
    writeFileSync(join(root, "LICENSE"), "MIT licence text.\n");
    expect(await run(["package", "kit-b"], options).code).toBe(0);
    const other = join(root, "packages/data/kit-b");
    expect(JSON.parse(readFileSync(join(other, "package.json"), "utf8"))).toMatchObject({
      license: "MIT",
    });
    expect(readFileSync(join(other, "LICENSE"), "utf8")).toBe("MIT licence text.\n");
  });

  it("creates a service with its area", async () => {
    expect(await run(["service", "orders"], { area: "app" }).code).toBe(0);
    expect(
      JSON.parse(readFileSync(join(root, "services/orders/package.json"), "utf8")) as unknown,
    ).toMatchObject({ stackra: { kind: "package", tier: "service", runtimes: ["node"] } });
    expect(readFileSync(join(root, "services/orders/stackra.config.ts"), "utf8")).toContain(
      "defineService({ area: ApiArea.App })",
    );
    expect(existsSync(join(root, "services/orders/runway.yaml"))).toBe(true);
  });

  it("creates a complete service: the root module's test, no tool config, a clean checkService", async () => {
    const { code, output } = run(["service", "demo"], { area: "app", summary: "Demo." });
    expect(await code).toBe(0);
    const folder = join(root, "services/demo");
    const files = filesUnder(folder);
    expect(files).toEqual(expect.arrayContaining(["src/__tests__/demo.module.test.ts"]));
    // Gen writes the root module (`#stackra/module`): an authored one that states nothing is `empty_module`.
    expect(files).not.toContain("src/demo.module.ts");
    expect(files.filter((file) => /^(vitest|tsdown)[^/]*config/.test(file))).toEqual([]);
    const pkg = JSON.parse(
      readFileSync(join(folder, "package.json"), "utf8"),
    ) as PackageManifest & {
      scripts: Record<string, string>;
    };
    expect(pkg.scripts["test:int"]).toBeUndefined();
    expect(checkService({ dir: "services/demo", pkg, paths: files })).toEqual([]);
    expect(output()).toContain("pnpm install && stackra gen && stackra test");
    // The workspace already existed: nothing of it is written.
    expect(existsSync(join(root, ".npmrc"))).toBe(false);
  });

  it("adds the example module and test:int with --data", async () => {
    expect(await run(["service", "demo"], { area: "app", data: true }).code).toBe(0);
    const folder = join(root, "services/demo");
    expect(filesUnder(folder)).toEqual(
      expect.arrayContaining([
        "src/modules/notes/models/note.model.ts",
        "src/modules/notes/database/migrations/0001-create-notes.migration.ts",
        "src/modules/notes/database/migrations/__tests__/0001-create-notes.migration.test.ts",
        "src/modules/notes/database/migrations/__tests__/0001-create-notes.migration.int.test.ts",
      ]),
    );
    const pkg = JSON.parse(readFileSync(join(folder, "package.json"), "utf8")) as {
      scripts: Record<string, string>;
      devDependencies: Record<string, string>;
    };
    expect(pkg.scripts["test:int"]).toBe("stackra test --tier int");
    expect(pkg.devDependencies["@stackra/testing"]).toBe("workspace:*");
    expect(pkg.devDependencies["testcontainers"]).toBe("catalog:");
  });

  it("adds the catalog entries a --data service names that the workspace lacks, keeping the file (R2)", async () => {
    // The starter's shape: the default catalog under `catalogs`, a comment, and zod already there.
    writeFileSync(
      join(root, "pnpm-workspace.yaml"),
      [
        "packages:",
        "  - services/*",
        "# The versions every member names.",
        "catalogs:",
        "  default:",
        "    # Schemas.",
        "    zod: 4.6.7",
        "",
      ].join("\n"),
    );
    const { code, output } = run(["service", "notes"], { area: "app", data: true });
    expect(await code).toBe(0);
    const workspace = readFileSync(join(root, "pnpm-workspace.yaml"), "utf8");
    expect(workspace).toContain("# The versions every member names.");
    expect(workspace).toContain("# Schemas.");
    // The three PGlite peers, at the versions the CLI ships, in the existing default catalog and in key order.
    expect(workspace).toMatch(
      /default:\n(?:.*\n)*?\s+"@electric-sql\/pglite": 0\.5\.15\n\s+"@electric-sql\/pglite-pgvector": 0\.0\.16\n/,
    );
    expect(workspace).toContain('"@mikro-orm/pglite": 7.2.5');
    expect(workspace.match(/zod:/g)).toHaveLength(1);
    expect(workspace).not.toMatch(/^catalog:/m);
    expect(output()).toContain("Changed:\n  pnpm-workspace.yaml (added ");
    expect(output()).toContain("@electric-sql/pglite@0.5.15 (catalog default)");
    // A second service finds every entry there and leaves the file alone.
    expect(await run(["service", "other"], { area: "app", data: true }).code).toBe(0);
    expect(readFileSync(join(root, "pnpm-workspace.yaml"), "utf8")).toBe(workspace);
  });

  it("writes the workspace root when --repo names a folder with none, never over an existing one", async () => {
    const fresh = join(root, "fresh");
    mkdirSync(fresh);
    const { code, output } = run(["service", "demo"], { area: "app", repo: "../fresh" });
    expect(await code).toBe(0);
    expect(filesUnder(fresh)).toEqual(
      expect.arrayContaining([
        "package.json",
        "pnpm-workspace.yaml",
        ".npmrc",
        "services/demo/package.json",
      ]),
    );
    // The `stackra` catalog is sorted, so `@stackra/app` follows whatever sorts before it (`@stackra/actions`, the
    // wiring packages gen imports): match it anywhere inside that catalog, pinned to an exact version.
    expect(readFileSync(join(fresh, "pnpm-workspace.yaml"), "utf8")).toMatch(
      /stackra:\n(?:\s+"@stackra\/[a-z-]+": \d+\.\d+\.\d+\n)*\s+"@stackra\/app": \d+\.\d+\.\d+/,
    );
    expect(readFileSync(join(fresh, ".npmrc"), "utf8")).toBe(
      "@stackra:registry=https://npm.figentra.com/\n@stackra-pro:registry=https://npm.figentra.com/\n",
    );
    const pkg = JSON.parse(readFileSync(join(fresh, "services/demo/package.json"), "utf8")) as {
      dependencies: Record<string, string>;
    };
    expect(pkg.dependencies["@stackra/app"]).toBe("catalog:stackra");
    // A fresh workspace names no Encore version: the CLI's default (ENCORE_VERSION) is pinned literally.
    expect(pkg.dependencies["encore.dev"]).toBe(ENCORE_VERSION);
    expect(output()).toContain("wrote pnpm-workspace.yaml");
    // A second service finds the root and leaves it alone.
    const before = readFileSync(join(fresh, "pnpm-workspace.yaml"), "utf8");
    expect(await run(["service", "other"], { area: "app", repo: "../fresh" }).code).toBe(0);
    expect(readFileSync(join(fresh, "pnpm-workspace.yaml"), "utf8")).toBe(before);
  });

  it("names a service from the root runway product key, in the template shape", async () => {
    writeFileSync(join(root, "runway.yaml"), "version: 3\nproduct:\n  key: velora\n");
    writeFileSync(
      join(root, "pnpm-workspace.yaml"),
      "packages: []\ncatalogs:\n  stackra:\n    '@stackra/contracts': 0.1.0\n",
    );
    expect(await run(["service", "salon"], { area: "app" }).code).toBe(0);
    const pkg = JSON.parse(readFileSync(join(root, "services/salon/package.json"), "utf8")) as {
      name: string;
      imports: Record<string, unknown>;
      exports: Record<string, unknown>;
      dependencies: Record<string, string>;
    };
    expect(pkg.name).toBe("@figentra/velora-service-salon");
    expect(pkg.dependencies["@stackra/contracts"]).toBe("catalog:stackra");
    // gen's server entry and Encore app import @stackra/app and @stackra/container; gen refuses them undeclared.
    expect(pkg.dependencies["@stackra/app"]).toBe("catalog:stackra");
    expect(pkg.dependencies["@stackra/container"]).toBe("catalog:stackra");
    expect(Object.keys(pkg.imports)).toEqual(expect.arrayContaining(["#src/*", "#assets/*"]));
    expect(pkg.exports).toEqual({ "./assets/*": "./assets/*" });
    expect(existsSync(join(root, "services/salon/assets/.gitkeep"))).toBe(true);
  });

  it("pins the workspace's reference encore.dev, the root package.json stackra.engine first (STA-2794)", async () => {
    writeFileSync(join(root, "package.json"), '{ "stackra": { "engine": "1.60.1" } }\n');
    expect(await run(["service", "orders"], { area: "app" }).code).toBe(0);
    const pkg = JSON.parse(readFileSync(join(root, "services/orders/package.json"), "utf8")) as {
      dependencies: Record<string, string>;
      sideEffects?: unknown;
    };
    expect(pkg.dependencies["encore.dev"]).toBe("1.60.1");
    expect(pkg.sideEffects).toBeUndefined();
  });

  it("names a member from --scope", async () => {
    expect(await run(["service", "orders"], { area: "app", scope: "@acme" }).code).toBe(0);
    expect(
      await run(["package", "loyalty-kit"], { category: "data", scope: "commerce" }).code,
    ).toBe(0);
    expect(nameOf("services/orders")).toBe("@acme/service-orders");
    expect(nameOf("packages/data/loyalty-kit")).toBe("@figentra/commerce-loyalty-kit");
  });

  it("regenerates over an existing member with --over", async () => {
    const folder = join(root, "services/orders");
    mkdirSync(join(folder, "src/modules/orders"), { recursive: true });
    writeFileSync(join(folder, "README.md"), "# authored\n");
    writeFileSync(
      join(folder, "runway.yaml"),
      "version: 3\nenvironments:\n  dev:\n    port: 4001\n",
    );
    writeFileSync(join(folder, "src/modules/orders/orders.module.ts"), "// authored\n");
    const { code, output } = run(["service", "orders"], { area: "app", over: true });
    expect(await code).toBe(0);
    expect(readFileSync(join(folder, "README.md"), "utf8")).toBe("# authored\n");
    expect(output()).toContain("--- services/orders/README.md (authored, kept)");
    expect(output()).toContain("-# authored");
    expect(output()).toContain("wrote services/orders/package.json");
    expect(output()).not.toContain("runway.yaml");
    expect(readFileSync(join(folder, "runway.yaml"), "utf8")).toContain("port: 4001");
    expect(readFileSync(join(folder, "src/modules/orders/orders.module.ts"), "utf8")).toBe(
      "// authored\n",
    );
    // `src/` is create-only: the root module and its test are neither written nor diffed under --over.
    writeFileSync(join(folder, "src/orders.module.ts"), "// edited\n");
    const again = run(["service", "orders"], { area: "app", over: true });
    expect(await again.code).toBe(0);
    expect(readFileSync(join(folder, "src/orders.module.ts"), "utf8")).toBe("// edited\n");
    expect(again.output()).not.toContain("src/orders");
    expect(again.output()).not.toContain("src/__tests__");
    expect(existsSync(join(folder, "src/__tests__/orders.module.test.ts"))).toBe(false);
    expect(existsSync(join(folder, "CHANGELOG.md"))).toBe(false);
    expect(existsSync(join(folder, "stackra.config.ts"))).toBe(true);
  });

  it("has one service path: the old service template and its scaffold kind are gone", async () => {
    const core = join(import.meta.dirname, "../../../../../../..");
    expect(existsSync(join(core, "tools/scaffold/templates/services"))).toBe(false);
    expect(Object.keys(SCAFFOLD_KINDS)).not.toContain("service");
    expect(NEW_COMMAND.usage).toContain("service");
  });

  it("creates a seed pack with its profiles", async () => {
    expect(await run(["seed-pack", "commerce"]).code).toBe(0);
    expect(readFileSync(join(root, "seed-packs/commerce/seed-pack.yaml"), "utf8")).toContain(
      "key: seed-pack:commerce",
    );
    for (const profile of ["minimal", "demo", "test"])
      expect(existsSync(join(root, `seed-packs/commerce/profiles/${profile}/README.md`))).toBe(
        true,
      );
  });

  it("writes nothing with --dry-run and lists what it would write, for every kind", async () => {
    const before = filesUnder(root);
    const pkg = run(["package", "loyalty-kit"], {
      category: "data",
      summary: "Rewards.",
      "dry-run": true,
    });
    expect(await pkg.code).toBe(0);
    expect(pkg.output()).toMatch(/^Would create packages\/data\/loyalty-kit:\n/);
    expect(pkg.output()).toContain("  packages/data/loyalty-kit/package.json\n");
    expect(pkg.output()).toContain("  packages/data/loyalty-kit/LICENSE\n");
    const service = run(["service", "orders"], { area: "app", data: true, "dry-run": true });
    expect(await service.code).toBe(0);
    // gen writes the root module; the scaffold writes only its test (`src/<name>.module.ts` is an opt-in override).
    expect(service.output()).toContain("  services/orders/src/__tests__/orders.module.test.ts\n");
    expect(service.output()).not.toContain("  services/orders/src/orders.module.ts\n");
    expect(service.output()).toContain(
      "  services/orders/src/modules/notes/models/note.model.ts\n",
    );
    const pack = run(["seed-pack", "commerce"], { "dry-run": true });
    expect(await pack.code).toBe(0);
    expect(pack.output()).toContain("  seed-packs/commerce/seed-pack.yaml\n");
    expect(filesUnder(root)).toEqual(before);
    expect(existsSync(join(root, "services"))).toBe(false);
  });

  it("lists the workspace files too with --dry-run --repo into a folder with no workspace", async () => {
    const empty = join(root, "empty");
    const { code, output } = run(["service", "orders"], {
      area: "app",
      repo: empty,
      "dry-run": true,
    });
    expect(await code).toBe(0);
    expect(output()).toContain("  pnpm-workspace.yaml\n");
    expect(output()).toContain("  services/orders/package.json\n");
    expect(existsSync(empty)).toBe(false);
  });

  it("lists only the missing files with --dry-run --over, outside src/", async () => {
    expect(await run(["service", "orders"], { area: "app" }).code).toBe(0);
    rmSync(join(root, "services/orders/README.md"));
    rmSync(join(root, "services/orders/src"), { recursive: true });
    const { code, output } = run(["service", "orders"], {
      area: "app",
      over: true,
      "dry-run": true,
    });
    expect(await code).toBe(0);
    expect(output()).toBe("Would write services/orders:\n  services/orders/README.md\n");
    expect(existsSync(join(root, "services/orders/README.md"))).toBe(false);
  });

  it("makes a standard category's folder a fresh app lacks, and refuses an unknown missing one", async () => {
    rmSync(join(root, "packages"), { recursive: true });
    const { code, output } = run(["package", "loyalty-kit"], { category: "commerce" });
    expect(await code).toBe(0);
    expect(output()).toContain("created packages/commerce/loyalty-kit");
    expect(existsSync(join(root, "packages/commerce/loyalty-kit/package.json"))).toBe(true);
    await expect(run(["package", "x"], { category: "nowhere" }).code).rejects.toThrow(
      /packages\/nowhere does not exist; pick an existing category folder or one of foundation, /,
    );
  });

  it("refuses a --port that is no TCP port as a usage error, before anything renders (F-20)", async () => {
    for (const port of ["abc", "0", "65536", "80.5"])
      await expect(run(["app:docs", "handbook"], { port }).code).rejects.toThrow(
        "--port takes a TCP port from 1 to 65535",
      );
  });

  it("refuses what it cannot create", async () => {
    await expect(run(["app", "web"]).code).rejects.toThrow(CliUsageError);
    await expect(run(["package", "Bad_Name"], { category: "data" }).code).rejects.toThrow(
      CliUsageError,
    );
    await expect(run(["package", "x"], { category: "nowhere" }).code).rejects.toThrow(
      CliUsageError,
    );
    await expect(run(["service", "x"], { area: "intranet" }).code).rejects.toThrow(CliUsageError);
    await expect(run(["service", "x"], { area: "app", scope: "Bad Scope" }).code).rejects.toThrow(
      CliUsageError,
    );
    await run(["seed-pack", "commerce"]).code;
    await expect(run(["seed-pack", "commerce"]).code).rejects.toThrow(CliUsageError);
  });

  it("renders a template kind from tools/scaffold/templates, and refuses one without a description", async () => {
    const core = join(import.meta.dirname, "../../../../../../..");
    const scaffold = (values: CliContext["values"]) => {
      const { io, output } = captureIo();
      const code = NEW_COMMAND.run({
        cwd: core,
        io,
        values,
        positionals: ["app:docs", "handbook"],
        rest: [],
        cli: async () => 0,
      });
      return { code, output };
    };
    const made = scaffold({
      description: "A handbook site.",
      summary: "Use it for the handbook.",
      "dry-run": true,
    });
    expect(await made.code).toBe(0);
    expect(made.output()).toMatch(/^Would create apps\/handbook:\n {2}\S/);
    expect(made.output()).toContain("  src/config/docs.config.ts\n");
    const refused = scaffold({ "dry-run": true });
    expect(await refused.code).toBe(1);
    expect(refused.output()).toMatch(/^--description is required/);
  });

  // @covers sta-3669
  it("makes a product UI package in one command, with a choice of entries, and lists the kind in --help", async () => {
    expect(NEW_COMMAND.usage).toContain("|ui-package|");
    const core = join(import.meta.dirname, "../../../../../../..");
    const uiPackage = (values: CliContext["values"]) => {
      const { io, output } = captureIo();
      const code = NEW_COMMAND.run({
        cwd: core,
        io,
        values: {
          description: "Acme's screens.",
          summary: "Add Acme's console pages, landing sections and phone screens here.",
          "dry-run": true,
          ...values,
        },
        positionals: ["ui-package", "acme-ui"],
        rest: [],
        cli: async () => 0,
      });
      return { code, output };
    };
    const all = uiPackage({});
    expect(await all.code).toBe(0);
    expect(all.output()).toMatch(/^Would create packages\/experience\/acme-ui:\n/);
    for (const file of ["src/console.tsx", "src/landing.tsx", "src/native.tsx", "tsdown.config.ts"])
      expect(all.output()).toContain(`  ${file}\n`);
    const some = uiPackage({ entries: "console,native" });
    expect(await some.code).toBe(0);
    expect(some.output()).toContain("  src/native.tsx\n");
    expect(some.output()).not.toContain("src/landing.tsx");
    const refused = uiPackage({ entries: "react" });
    expect(await refused.code).toBe(1);
    expect(refused.output()).toMatch(/^unknown entry "react"/);
  });
  it("adds a module to the service it runs in, and lists it first on a dry run", async () => {
    const service = join(root, "services/shop");
    mkdirSync(join(service, "src"), { recursive: true });
    writeFileSync(
      join(service, "stackra.config.ts"),
      'import { ApiArea, defineService } from "@stackra/contracts";\n\nexport default defineService({ area: ApiArea.App });\n',
    );
    writeFileSync(
      join(service, "package.json"),
      `${JSON.stringify({ name: "@acme/service-shop", dependencies: { "@stackra/app": "catalog:stackra" } })}\n`,
    );
    const feature = (positionals: readonly string[], values: CliContext["values"] = {}) => {
      const { io, output } = captureIo();
      const code = NEW_COMMAND.run({
        cwd: service,
        io,
        values,
        positionals,
        rest: [],
        cli: async () => 0,
      });
      return { code, output };
    };

    const dry = feature(["module", "orders"], { "dry-run": true });
    expect(await dry.code).toBe(0);
    expect(dry.output()).toContain(
      "Would create in services/shop:\n  src/modules/orders/access/order.permissions.ts\n",
    );
    expect(existsSync(join(service, "src/modules"))).toBe(false);

    const made = feature(["module", "orders"], { fields: "title:string" });
    expect(await made.code).toBe(0);
    expect(made.output()).toContain("  src/modules/orders/models/order.model.ts\n");
    expect(made.output()).toContain(
      "Changed:\n  package.json (declared @stackra/contracts, @stackra/database",
    );
    expect(made.output()).toContain(
      "next, in services/shop: `pnpm install && stackra gen && stackra test`",
    );

    const action = feature(["action", "create-order"], { module: "orders" });
    expect(await action.code).toBe(0);
    expect(action.output()).toContain(
      "  src/modules/orders/access/order.permissions.ts (added create at L2)\n",
    );
    await expect(feature(["action"]).code).rejects.toThrow(
      "name the action: stackra new action <name>",
    );
  });
});
