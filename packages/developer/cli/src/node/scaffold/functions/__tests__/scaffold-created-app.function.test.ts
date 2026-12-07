/**
 * Stackra file contract:
 * Purpose: unit tests of `scaffold` for `stackra new app:console|app:docs|app:mobile` in an app made by `stackra
 *          create` (STA-3470): a temp workspace laid out as the `internal` starter profile lays it out (root
 *          `package.json` with `stackra.scope`, a root runway with a console surface on `stackra/console@0`, a
 *          `pnpm-workspace.yaml` listing only `packages/*\/*` and `services/*`, the `stackra` catalog, no
 *          `tools/scaffold` and no core checkout) renders each app from the copy `@stackra/cli` ships; the member takes
 *          the app's scope, `catalog:stackra` for the framework and none of core's repository links, passes the
 *          product's member rules (`checkMember` and `checkMemberFiles` as `validate` runs them in a product: name,
 *          catalogs, one `tier:app` tag, a typescript-config preset, README, AGENTS with PII, CHANGELOG, no LICENSE),
 *          carries a `stackra` block and a contract docblock on every authored code file; `apps/*` joins the workspace
 *          once, comments kept; `--dry-run` writes nothing and still reports the glob; the notes name the console
 *          surface already on and the mobile app id.
 * Boundary: test only; writes throwaway workspaces in the OS temp directory and stands in a fake CLI package root
 *           holding a copy of core's authored templates, as the build ships them. Formatting is off (no install).
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0126 (scaffold templates); ADR 0515 (create, the starter
 *                     profiles); ADR 0436 (decision 3); ADR 0453 (decision 11); STA-3470.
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

import {
  checkMember,
  checkMemberFiles,
  stripJsonc,
  type PackageManifest,
} from "@stackra/repo-checks/node";
import { parse } from "yaml";

import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { cliPackageRoot } from "#node/functions/cli-package-root.function";
import type * as CliPackageRootModule from "#node/functions/cli-package-root.function";
import { SCAFFOLD_TEMPLATE_PATHS } from "#node/scaffold/constants/scaffold-template-paths.constant";
import { scaffold } from "#node/scaffold/functions/scaffold.function";

vi.mock("#node/functions/cli-package-root.function", async (original) => {
  const actual = await original<typeof CliPackageRootModule>();
  return { cliPackageRoot: vi.fn(actual.cliPackageRoot) };
});

/** Core's authored templates, which the build copies into the published CLI. */
const AUTHORED = join(
  import.meta.dirname,
  "../../../../../../../..",
  SCAFFOLD_TEMPLATE_PATHS.repository,
);

/** The workspace file of the `internal` starter profile: commented, no `apps/*`, the `stackra` catalog. */
const WORKSPACE = [
  "# Stackra file contract:",
  "# Purpose: workspace members, the only source of versions (catalogs) and the install policy.",
  "packages:",
  "  - packages/*/*",
  "  - services/*",
  "",
  "# `strict`: `pnpm add` only accepts a version that already exists in a catalog.",
  "catalogMode: strict",
  "",
  "catalogs:",
  "  default:",
  "    react: 19.2.0",
  '    "react-dom": 19.2.0',
  '    "@types/node": 24.10.1',
  "  quality:",
  "    oxfmt: 0.20.0",
  "    oxlint: 1.30.0",
  "    vitest: 4.0.10",
  "  stackra:",
  '    "@stackra/cli": 0.34.1',
  '    "@stackra/contracts": 0.34.1',
  '    "@stackra/gen": 0.34.1',
  '    "@stackra/tokens": 0.34.1',
  '    "@stackra/typescript-config": 0.34.1',
  '    "@stackra/vitest-config": 0.34.1',
  "",
].join("\n");

/** The root runway of the `internal` profile: the product key and the console surface on core's line. */
const RUNWAY = [
  "version: 3",
  "product:",
  "  key: harbor",
  "surfaces:",
  "  console:",
  "    shell: stackra/console@0",
  "    delivery: static",
  "",
].join("\n");

/** The app kinds a product reaches for first, with the name each renders under. */
const APPS: readonly (readonly [kind: string, name: string, tsconfig: string])[] = [
  ["app:console", "studio", "@stackra/typescript-config/vite"],
  ["app:docs", "docs", "@stackra/typescript-config/node"],
  ["app:mobile", "companion", "@stackra/typescript-config/expo"],
];

/** A scaffold token `scaffold` must have replaced. */
const TOKENS = /\{\{\s*(NAME|PACKAGE|PASCAL|TITLE|DESCRIPTION|PORT|CATEGORY|ENTRIES)\s*\}\}/;

let scratch: string;
let app: string;

/** Every file under `dir`, relative to it. */
const walk = (dir: string, prefix = ""): string[] =>
  readdirSync(join(dir, prefix), { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? walk(dir, join(prefix, entry.name)) : [join(prefix, entry.name)],
  );

/** A parsed JSON or JSONC file of the rendered member. */
const read = <T>(dest: string, file: string): T =>
  JSON.parse(stripJsonc(readFileSync(join(dest, file), "utf8"))) as T;

/** Render one app kind into the created app, from the shipped copy only. */
const render = (kind: string, name: string, dryRun = false): ReturnType<typeof scaffold> =>
  scaffold({
    kind,
    name,
    home: app,
    description: `The ${name} app of Harbor.`,
    summary: `Reach for it when working on the ${name} surface of Harbor.`,
    format: false,
    dryRun,
  });

beforeEach(() => {
  scratch = mkdtempSync(join(tmpdir(), "stackra-created-app-"));
  app = join(scratch, "harbor");
  mkdirSync(join(app, "services/example"), { recursive: true });
  writeFileSync(
    join(app, "package.json"),
    `${JSON.stringify({ name: "harbor", private: true, stackra: { scope: "@harbor" } }, null, 2)}\n`,
  );
  writeFileSync(join(app, "runway.yaml"), RUNWAY);
  writeFileSync(join(app, "pnpm-workspace.yaml"), WORKSPACE);
  writeFileSync(join(app, "LICENSE"), "Proprietary.\n");
  // The published CLI: its package root holds `dist/scaffold-templates`, a copy of core's authored templates.
  const cli = join(scratch, "cli");
  cpSync(AUTHORED, join(cli, SCAFFOLD_TEMPLATE_PATHS.shipped), { recursive: true });
  vi.mocked(cliPackageRoot).mockReturnValue(cli);
});

afterEach(() => {
  rmSync(scratch, { recursive: true, force: true });
  vi.mocked(cliPackageRoot).mockReset();
});

describe("stackra new app:* in an app made by stackra create", () => {
  it("has no core templates of its own, so every render comes from the shipped copy", () => {
    expect(existsSync(join(app, SCAFFOLD_TEMPLATE_PATHS.repository))).toBe(false);
  });

  for (const [kind, name, preset] of APPS)
    it(`renders ${kind} ${name} as a member that passes the product's member rules`, () => {
      const made = render(kind, name);
      expect(made.rel).toBe(`apps/${name}`);
      const files = walk(made.dest);
      expect(files.sort()).toEqual([...made.files].sort());
      for (const file of files) {
        const text = readFileSync(join(made.dest, file), "utf8");
        expect(text, `token left in ${file}`).not.toMatch(TOKENS);
        // The product's own name, never core's placeholder name for an app.
        expect(text, `core's app name in ${file}`).not.toContain(`@figentra/${name}`);
      }

      const pkg = read<PackageManifest>(made.dest, "package.json");
      expect(pkg.name).toBe(`@harbor/${name}`);
      expect(pkg.license).toBe("UNLICENSED");
      // A product's app links to the product's repository, which core cannot know.
      for (const link of ["homepage", "bugs", "author", "repository"])
        expect(pkg, `core's ${link} in a product`).not.toHaveProperty(link);
      expect(pkg.stackra).toMatchObject({ kind: "package", tier: "app" });
      expect(pkg.stackra?.runtimes?.length).toBeGreaterThan(0);
      expect(pkg.stackra?.summary).toBe(
        `Reach for it when working on the ${name} surface of Harbor.`,
      );
      // The framework from the product's `stackra` catalog, never core's `workspace:*`.
      for (const field of ["dependencies", "devDependencies"] as const)
        for (const [dep, version] of Object.entries(pkg[field] ?? {}))
          if (dep.startsWith("@stackra/")) expect(version, dep).toBe("catalog:stackra");

      const turbo = read<{ extends?: string[]; tags?: string[] }>(made.dest, "turbo.jsonc");
      const tsconfig = read<{ extends?: string }>(made.dest, "tsconfig.json");
      expect(turbo.tags?.filter((tag) => tag.startsWith("tier:"))).toEqual(["tier:app"]);
      expect(tsconfig.extends).toBe(preset);
      // `validate` in a product: `stackra: false` (the product names its own members, ADR 0349).
      expect(checkMember({ dir: made.rel, pkg, turbo, tsconfig, stackra: false })).toEqual([]);
      expect(
        checkMemberFiles({
          dir: made.rel,
          pkg,
          files: readdirSync(made.dest),
          agents: readFileSync(join(made.dest, "AGENTS.md"), "utf8"),
          licenseText: undefined,
          rootLicense: "Proprietary.\n",
          stackra: false,
        }),
      ).toEqual([]);

      // Every authored code file opens with the contract docblock (a tool-generated `.d.ts` says it is one).
      for (const file of files.filter((f) => /\.(ts|tsx|js)$/.test(f))) {
        const text = readFileSync(join(made.dest, file), "utf8");
        if (/generated by/i.test(text.split("\n")[0] ?? "")) continue;
        expect(
          text.startsWith("/**\n * Stackra file contract:"),
          `no contract docblock in ${file}`,
        ).toBe(true);
      }
    });

  it("adds apps/* to the workspace once, keeping its comments and catalogs", () => {
    const first = render("app:console", "studio");
    expect(first.workspace).toBe("apps/*");
    const after = readFileSync(join(app, "pnpm-workspace.yaml"), "utf8");
    expect(after).toBe(WORKSPACE.replace("  - services/*\n", "  - services/*\n  - apps/*\n"));
    expect((parse(after) as { packages: string[] }).packages).toEqual([
      "packages/*/*",
      "services/*",
      "apps/*",
    ]);
    const second = render("app:docs", "docs");
    expect(second.workspace).toBe(undefined);
    expect(readFileSync(join(app, "pnpm-workspace.yaml"), "utf8")).toBe(after);
  });

  it("writes nothing on a dry run and still says it would add apps/*", () => {
    const made = render("app:mobile", "companion", true);
    expect(made.workspace).toBe("apps/*");
    expect(made.files).toContain("stackra.config.ts");
    expect(existsSync(join(app, "apps"))).toBe(false);
    expect(readFileSync(join(app, "pnpm-workspace.yaml"), "utf8")).toBe(WORKSPACE);
  });

  it("names the console surface already on and the app id a mobile app still needs", () => {
    expect(render("app:console", "operator", true).notes).toEqual([
      expect.stringContaining("console surface on stackra/console@0"),
    ]);
    expect(render("app:mobile", "companion", true).notes).toEqual([
      expect.stringContaining("would add mobile.companion (member: apps/companion)"),
    ]);
    expect(render("app:docs", "docs", true).notes).toEqual([]);
  });

  it("adds the mobile app's root runway entry, keeping the rest, and never adds it twice (STA-3665)", () => {
    const made = render("app:mobile", "companion");
    expect(made.notes).toEqual([expect.stringContaining("added mobile.companion")]);
    const runway = parse(readFileSync(join(app, "runway.yaml"), "utf8")) as Record<string, unknown>;
    expect(runway["surfaces"]).toEqual({
      console: { shell: "stackra/console@0", delivery: "static" },
    });
    expect(runway["mobile"]).toEqual({
      companion: {
        member: "apps/companion",
        identity: { name: { en: "Companion" } },
        eas: { channel: "production" },
      },
    });
    const text = readFileSync(join(app, "runway.yaml"), "utf8");
    rmSync(join(app, "apps"), { recursive: true });
    expect(render("app:mobile", "companion").notes).toEqual([
      expect.stringContaining("runway.yaml already has mobile.companion"),
    ]);
    expect(readFileSync(join(app, "runway.yaml"), "utf8")).toBe(text);
  });

  it("takes --scope over the app's own scope", () => {
    const made = scaffold({
      kind: "app:console",
      name: "studio",
      home: app,
      scope: "@acme",
      description: "The studio.",
      summary: "Reach for it for the studio.",
      format: false,
    });
    expect(read<PackageManifest>(made.dest, "package.json").name).toBe("@acme/studio");
  });
});
