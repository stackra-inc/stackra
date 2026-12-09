/**
 * Stackra file contract:
 * Purpose: unit tests of `scaffoldTemplates` and of `scaffold` in a workspace without templates (an app made by
 *          `stackra create`, STA-1954): the workspace's own `tools/scaffold/templates` win, else the copy shipped in
 *          `@stackra/cli` (`dist/scaffold-templates`, which `tsdown.config.ts` copies), else a clear error; and a
 *          template kind renders into such a workspace from the shipped copy; the build config copies core's
 *          templates to that path, which the published `files` hold; a member rendered into a product points its
 *          catalog references at the product's catalogs. The shipped copy holds no `package.json` (each template's
 *          manifest ships as `package.json.tmpl`, which the build renames and `scaffold` writes back, STA-3711), so
 *          the release gate's publint finds no nested manifest in the tarball.
 * Boundary: test only; writes throwaway workspaces in the OS temp directory and stands in a fake CLI package root.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0126 (scaffold templates); ADR 0515.
 */
import {
  cpSync,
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

import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { cliPackageRoot } from "#node/functions/cli-package-root.function";
import type * as CliPackageRootModule from "#node/functions/cli-package-root.function";
import { SCAFFOLD_TEMPLATE_PATHS } from "#node/scaffold/constants/scaffold-template-paths.constant";
import { scaffold } from "#node/scaffold/functions/scaffold.function";
import { scaffoldTemplates } from "#node/scaffold/functions/scaffold-templates.function";

vi.mock("#node/functions/cli-package-root.function", async (original) => {
  const actual = await original<typeof CliPackageRootModule>();
  return { cliPackageRoot: vi.fn(actual.cliPackageRoot) };
});

/** Core's authored templates, the source of the shipped copy. */
const CORE = join(import.meta.dirname, "../../../../../../../..");
const AUTHORED = join(CORE, SCAFFOLD_TEMPLATE_PATHS.repository);

/** The build config, as tsdown loads it: the copy entry and the hook that renames the shipped manifests. */
interface CliBuildConfig {
  copy?: readonly { from: string; to: string; rename: string }[];
  hooks?: { "build:done"?: (context: { options: { outDir: string } }) => void };
}

/** `tsdown.config.ts` of @stackra/cli. */
const buildConfig = async (): Promise<CliBuildConfig> =>
  (await import(new URL("../../../../../tsdown.config.ts", import.meta.url).href))
    .default as CliBuildConfig;

/** Every file under `dir` named `name`, relative to `dir`. */
const named = (dir: string, name: string): string[] =>
  readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name === name)
    .map((entry) => join(entry.parentPath, entry.name).slice(dir.length + 1))
    .toSorted();

/**
 * Lays core's templates into `cli` as the build ships them: the copy, then the `build:done` hook.
 *
 * @param cli - a stand-in `@stackra/cli` package root.
 * @returns the shipped template folder.
 */
async function shipLikeTheBuild(cli: string): Promise<string> {
  const shipped = join(cli, SCAFFOLD_TEMPLATE_PATHS.shipped);
  cpSync(AUTHORED, shipped, { recursive: true });
  const done = (await buildConfig()).hooks?.["build:done"];
  if (done === undefined) throw new Error("tsdown.config.ts has no build:done hook");
  done({ options: { outDir: join(cli, "dist") } });
  return shipped;
}

let scratch: string;

beforeEach(() => {
  scratch = mkdtempSync(join(tmpdir(), "stackra-templates-"));
});

afterEach(() => {
  rmSync(scratch, { recursive: true, force: true });
  vi.mocked(cliPackageRoot).mockClear();
});

describe("scaffoldTemplates", () => {
  it("takes the workspace's own templates first", () => {
    const own = join(scratch, "repo", SCAFFOLD_TEMPLATE_PATHS.repository);
    mkdirSync(own, { recursive: true });
    mkdirSync(join(scratch, "shipped"));
    expect(scaffoldTemplates(join(scratch, "repo"), join(scratch, "shipped"))).toBe(own);
  });

  it("falls back to the shipped copy when the workspace has none", () => {
    mkdirSync(join(scratch, "app"));
    mkdirSync(join(scratch, "shipped"));
    expect(scaffoldTemplates(join(scratch, "app"), join(scratch, "shipped"))).toBe(
      join(scratch, "shipped"),
    );
  });

  it("finds the shipped copy under the @stackra/cli package root by default", () => {
    const cli = join(scratch, "cli");
    mkdirSync(join(cli, SCAFFOLD_TEMPLATE_PATHS.shipped), { recursive: true });
    vi.mocked(cliPackageRoot).mockReturnValueOnce(cli);
    expect(scaffoldTemplates(join(scratch, "app"))).toBe(
      join(cli, SCAFFOLD_TEMPLATE_PATHS.shipped),
    );
  });

  it("refuses when neither exists, naming both places", () => {
    expect(() => scaffoldTemplates(join(scratch, "app"), join(scratch, "missing"))).toThrow(
      /no scaffold templates: tools\/scaffold\/templates is not in .*app and @stackra\/cli ships none at .*missing/,
    );
  });
});

describe("scaffold in a workspace without templates", () => {
  it("renders a template kind from the copy @stackra/cli ships", async () => {
    const app = join(scratch, "app");
    mkdirSync(app);
    writeFileSync(join(app, "pnpm-workspace.yaml"), "packages: []\n");
    writeFileSync(join(app, "LICENSE"), "MIT\n");
    const cli = join(scratch, "cli");
    const shipped = await shipLikeTheBuild(cli);
    expect(named(shipped, "package.json")).toEqual([]);
    // One lookup per render: the default `shipped` argument of `scaffoldTemplates`.
    vi.mocked(cliPackageRoot).mockReturnValueOnce(cli).mockReturnValueOnce(cli);
    const made = scaffold({
      kind: "package",
      name: "loyalty",
      category: "commerce",
      entries: "react",
      data: true,
      home: app,
      description: "Loyalty points.",
      summary: "Reach for it to reward repeat buyers.",
      format: false,
    });
    expect(made.rel).toBe("packages/commerce/loyalty");
    expect(made.files).toEqual(
      expect.arrayContaining([
        "package.json",
        "src/react/README.md",
        "src/node/database/migrations/README.md",
        "LICENSE",
      ]),
    );
    expect(existsSync(join(app, "packages/commerce/loyalty/package.json"))).toBe(true);
    expect(
      existsSync(join(app, "packages/commerce/loyalty", SCAFFOLD_TEMPLATE_PATHS.manifest)),
    ).toBe(false);
    // The manifest renders in full from its shipped name: the exports, imports and name `scaffold` writes.
    const loyalty = JSON.parse(
      readFileSync(join(app, "packages/commerce/loyalty/package.json"), "utf8"),
    ) as {
      description: string;
      exports: Record<string, unknown>;
      imports: Record<string, unknown>;
    };
    expect(loyalty.description).toBe("Loyalty points.");
    expect(Object.keys(loyalty.exports)).toEqual(
      expect.arrayContaining([".", "./node", "./assets/*"]),
    );
    expect(Object.keys(loyalty.imports)).toEqual(
      expect.arrayContaining(["#react/*", "#stackra/*"]),
    );
    expect(readFileSync(join(app, "packages/commerce/loyalty/LICENSE"), "utf8")).toBe("MIT\n");
    const docs = scaffold({
      kind: "app:docs",
      name: "handbook",
      home: app,
      description: "A handbook.",
      summary: "Use it for the handbook.",
      format: false,
    });
    expect(docs.files).toContain("src/config/docs.config.ts");
    expect(docs.files).toContain("package.json");
    expect(docs.files).not.toContain(SCAFFOLD_TEMPLATE_PATHS.manifest);
    expect(existsSync(join(app, "apps/handbook/src/config/docs.config.ts"))).toBe(true);
    expect(
      (
        JSON.parse(readFileSync(join(app, "apps/handbook/package.json"), "utf8")) as {
          description: string;
        }
      ).description,
    ).toBe("A handbook.");
  });
});

describe("scaffold into a product's catalogs", () => {
  it("points the template's catalog references at the product's catalogs and names what none holds", () => {
    const app = join(scratch, "app");
    mkdirSync(app);
    writeFileSync(
      join(app, "pnpm-workspace.yaml"),
      "catalogs:\n  default:\n    react: 19.2.0\n    react-dom: 19.2.0\n  build:\n    vite: 8.0.0\n",
    );
    const made = scaffold({
      kind: "app:console",
      name: "backoffice",
      home: CORE,
      root: app,
      description: "The back office.",
      summary: "Use it for staff screens.",
      format: false,
    });
    const pkg = JSON.parse(readFileSync(join(app, "apps/backoffice/package.json"), "utf8")) as {
      dependencies: Record<string, string>;
      devDependencies: Record<string, string>;
    };
    expect(pkg.dependencies["react"]).toBe("catalog:");
    expect(pkg.dependencies["react-dom"]).toBe("catalog:");
    expect(pkg.devDependencies["vite"]).toBe("catalog:build");
    expect(made.missing).toContain(`@heroui/react@${pkg.dependencies["@heroui/react"]}`);
    expect(made.missing.some((ref) => ref.startsWith("react@"))).toBe(false);
  });

  it("names a package after the product and takes the framework from catalog stackra", () => {
    const app = join(scratch, "app");
    mkdirSync(app);
    writeFileSync(join(app, "runway.yaml"), "product:\n  key: velora\n");
    writeFileSync(
      join(app, "pnpm-workspace.yaml"),
      'catalogs:\n  stackra:\n    "@stackra/vitest-config": 0.33.1\n    "@stackra/typescript-config": 0.33.1\n',
    );
    scaffold({
      kind: "package",
      name: "points",
      category: "commerce",
      home: CORE,
      root: app,
      description: "Points.",
      summary: "Reach for it for points.",
      format: false,
    });
    const pkg = JSON.parse(
      readFileSync(join(app, "packages/commerce/points/package.json"), "utf8"),
    ) as {
      name: string;
      devDependencies: Record<string, string>;
    };
    expect(pkg.name).toBe("@figentra/velora-points");
    expect(pkg.devDependencies["@stackra/vitest-config"]).toBe("catalog:stackra");
    expect(pkg.devDependencies["@stackra/typescript-config"]).toBe("catalog:stackra");
  });
});

describe("the build", () => {
  it("copies core's templates to the shipped path, inside the published files", async () => {
    const PACKAGE = join(import.meta.dirname, "../../../../..");
    const config = await buildConfig();
    // The build copies more than the templates (the upgrade notes, STA-145); exactly one entry ships them.
    const entries = (config.copy ?? []).filter(
      (candidate) => join(candidate.to, candidate.rename) === SCAFFOLD_TEMPLATE_PATHS.shipped,
    );
    expect(entries).toHaveLength(1);
    const [entry] = entries;
    expect(join(PACKAGE, entry?.from ?? "")).toBe(AUTHORED);
    expect(existsSync(AUTHORED)).toBe(true);
    expect(join(entry?.to ?? "", entry?.rename ?? "")).toBe(SCAFFOLD_TEMPLATE_PATHS.shipped);
    const manifest = JSON.parse(readFileSync(join(PACKAGE, "package.json"), "utf8")) as {
      files: string[];
    };
    expect(manifest.files).toContain(SCAFFOLD_TEMPLATE_PATHS.shipped.split("/")[0]);
  });

  it("ships every template manifest as package.json.tmpl, so the tarball holds no nested package.json", async () => {
    const authored = named(AUTHORED, "package.json");
    expect(authored.length).toBeGreaterThan(0);
    const shipped = await shipLikeTheBuild(join(scratch, "cli"));
    expect(named(shipped, "package.json")).toEqual([]);
    expect(named(shipped, SCAFFOLD_TEMPLATE_PATHS.manifest)).toEqual(
      authored.map((path) => join(path, "..", SCAFFOLD_TEMPLATE_PATHS.manifest)),
    );
    // A rebuild over an existing dist (watch) finds nothing left to rename and keeps the shipped names.
    (await buildConfig()).hooks?.["build:done"]?.({
      options: { outDir: join(scratch, "cli", "dist") },
    });
    expect(named(shipped, "package.json")).toEqual([]);
  });
});
