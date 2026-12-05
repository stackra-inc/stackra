/**
 * Stackra file contract:
 * Purpose: the gen acceptance test of `stackra make` (STA-3294 question 7): in a throwaway workspace whose service
 *          links the repository's own `@stackra/*` packages, `stackra make` writes through the shared generators, each
 *          call followed by gen over the member: a module; a tenant-owned model (string, integer, date fields); its
 *          create, update and delete actions and get and list queries; a second, global model in the same module
 *          (its migration `0002`, gen's real plural `categories`, decimal and boolean fields); and a custom snake_case
 *          verb (`category.bulk_archive`) whose new permissions class carries it as a static. Every gen run is clean
 *          (no refusal), and a final `gen --check` finds nothing stale. So the generated files are what gen accepts,
 *          not only what the golden files of `@stackra/mcp` freeze (review M4).
 * Boundary: test only; writes a workspace in the OS temp directory whose `node_modules` entries are links to the
 *           repository's packages (read, never written), and runs the real gen on it. Slower than a unit test (one
 *           TypeScript program per gen run), hence the long timeout.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-3294 question 7 (each kind generates files that gen accepts).
 */
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { runCommandForTest } from "@stackra/console/testing";
import { generate } from "@stackra/gen/node";
import { afterAll, beforeAll, describe, expect, it } from "@stackra/testing";

import { MakeCommand } from "#node/commands/make.command";
import { serviceExampleModule } from "#node/functions/service-example-module.function";
import type { TemplateOptions } from "#node/types/template-options.type";

/** The repository root, six folders above this file. */
const REPO = fileURLToPath(new URL("../../../../../../../", import.meta.url));

/** The packages the generated service imports, and the presets its tsconfig extends. */
const LINKED = [
  "@stackra/actions",
  "@stackra/app",
  "@stackra/cache",
  "@stackra/config",
  "@stackra/console",
  "@stackra/container",
  "@stackra/contracts",
  "@stackra/database",
  "@stackra/entitlements",
  "@stackra/events",
  "@stackra/iam",
  "@stackra/model",
  "@stackra/queue",
  "@stackra/scheduler",
  "@stackra/scope",
  "@stackra/storage",
  "@stackra/tenancy",
  "@stackra/tsdown-config",
  "@stackra/typescript-config",
  "@stackra/validation",
  "@stackra/vitest-config",
];

/**
 * The packages from the registry every generated service declares: the service runtime and zod (the generated schemas
 * import it), each linked from a repository member that installs it.
 */
const EXTERNAL: Readonly<Record<string, string>> = {
  "encore.dev": "services/example/node_modules/encore.dev",
  zod: "packages/developer/mcp/node_modules/zod",
};

/** Every package folder of the repository, by package name. */
function packageFolders(): Map<string, string> {
  const folders = new Map<string, string>();
  for (const category of readdirSync(join(REPO, "packages"), { withFileTypes: true })) {
    if (!category.isDirectory()) continue;
    const parent = join(REPO, "packages", category.name);
    for (const name of readdirSync(parent)) {
      const manifest = join(parent, name, "package.json");
      if (!existsSync(manifest)) continue;
      const pkg = JSON.parse(readFileSync(manifest, "utf8")) as { name?: string };
      if (pkg.name !== undefined) folders.set(pkg.name, join(parent, name));
    }
  }
  return folders;
}

let root: string;
let member: string;

/**
 * Lays out the service `name` in the workspace: its config, a `package.json` declaring `declared` (and the registry
 * packages), its tsconfig, and `node_modules` links to every linked package, `@stackra/tenancy` included, so a
 * dependency the generator adds resolves without an install.
 */
function layService(name: string, declared: readonly string[]): string {
  const folder = join(root, "services", name);
  mkdirSync(folder, { recursive: true });
  writeFileSync(
    join(folder, "stackra.config.ts"),
    'import { ApiArea, defineService } from "@stackra/contracts";\n\nexport default defineService({ area: ApiArea.App });\n',
  );
  writeFileSync(
    join(folder, "package.json"),
    `${JSON.stringify(
      {
        name: `@acme/service-${name}`,
        version: "0.0.0",
        private: true,
        type: "module",
        imports: {
          "#modules/*": ["./src/modules/*", "./src/modules/*.ts", "./src/modules/*/index.ts"],
          "#stackra/*": ["./.stackra/gen/*", "./.stackra/gen/*.ts", "./.stackra/gen/*/index.ts"],
        },
        dependencies: {
          ...Object.fromEntries(declared.map((dependency) => [dependency, "workspace:*"])),
          ...Object.fromEntries(Object.keys(EXTERNAL).map((dependency) => [dependency, "*"])),
        },
      },
      null,
      2,
    )}\n`,
  );
  writeFileSync(
    join(folder, "tsconfig.json"),
    '{ "extends": "@stackra/typescript-config/service" }\n',
  );
  const folders = packageFolders();
  for (const [dependency, path] of Object.entries(EXTERNAL))
    folders.set(dependency, realpathSync(join(REPO, path)));
  for (const dependency of [...LINKED, ...Object.keys(EXTERNAL)]) {
    const target = folders.get(dependency);
    if (target === undefined) throw new Error(`no package ${dependency} in the repository`);
    const link = join(folder, "node_modules", dependency);
    mkdirSync(dirname(link), { recursive: true });
    symlinkSync(target, link, "dir");
  }
  return folder;
}

beforeAll(() => {
  root = mkdtempSync(join(tmpdir(), "stackra-make-gen-"));
  writeFileSync(join(root, "pnpm-workspace.yaml"), 'packages:\n  - "services/*"\n');
  writeFileSync(join(root, "runway.yaml"), "version: 3\nenvironments: {}\n");
  member = layService("desk", LINKED);
});

afterAll(() => {
  rmSync(root, { recursive: true, force: true });
});

/** Runs `stackra make` with `--json` in the workspace and answers its result. */
async function make(args: string[]) {
  const run = await runCommandForTest([MakeCommand], ["make", ...args, "--json"], { cwd: root });
  if ((run.json as { data?: unknown } | undefined)?.data === undefined)
    throw new Error(`stackra make answered no result: ${run.stdout}${run.stderr}`);
  return {
    exitCode: run.exitCode,
    result: (run.json as { data: { ok: boolean; gen?: { output: string; codes: unknown[] } } })
      .data,
  };
}

describe("stackra make: the generated files pass gen", { timeout: 300_000 }, () => {
  it("writes a module, a model, an action and two queries, each followed by a clean gen", async () => {
    const steps = [
      ["module", "help-desk", "--member", "desk", "--description", "Tickets and their replies."],
      [
        "model",
        "Ticket",
        "--member",
        "desk",
        "--module",
        "help-desk",
        "--prefix",
        "tkt",
        "--field",
        "title:string:120",
        "--field",
        "body:string:2000?",
        "--field",
        "priority:integer",
        "--field",
        "dueAt:date?",
      ],
      [
        "action",
        "ticket.create",
        "--member",
        "desk",
        "--module",
        "help-desk",
        "--field",
        "title:string:120",
      ],
      ["query", "ticket.get", "--member", "desk", "--module", "help-desk"],
      ["query", "ticket.list", "--member", "desk", "--module", "help-desk"],
      [
        "action",
        "ticket.update",
        "--member",
        "desk",
        "--module",
        "help-desk",
        "--field",
        "title:string:120",
      ],
      ["action", "ticket.delete", "--member", "desk", "--module", "help-desk"],
      [
        "model",
        "Category",
        "--member",
        "desk",
        "--module",
        "help-desk",
        "--prefix",
        "cat",
        "--global",
        "--field",
        "name:string:80",
        "--field",
        "price:decimal?",
        "--field",
        "active:boolean",
      ],
      ["action", "category.bulk_archive", "--member", "desk", "--module", "help-desk"],
      ["query", "category.list", "--member", "desk", "--module", "help-desk"],
    ];
    for (const step of steps) {
      const { exitCode, result } = await make(step);
      expect({
        step: step.slice(0, 2),
        output: result.gen?.output,
        codes: result.gen?.codes,
      }).toEqual({
        step: step.slice(0, 2),
        output: expect.any(String),
        codes: [],
      });
      expect(exitCode).toBe(0);
      expect(result.ok).toBe(true);
    }
    const manifest = JSON.parse(readFileSync(join(member, "stackra.manifest.json"), "utf8")) as {
      actions?: { key: string }[];
    };
    // The service's own calls (a hosted package's, such as tenancy's, are listed beside them).
    const own = (manifest.actions ?? [])
      .map((action) => action.key)
      .filter((key) => key.startsWith("help_desk."));
    expect(own.toSorted()).toEqual([
      "help_desk.category.bulk_archive@1",
      "help_desk.category.list@1",
      "help_desk.ticket.create@1",
      "help_desk.ticket.delete@1",
      "help_desk.ticket.get@1",
      "help_desk.ticket.list@1",
      "help_desk.ticket.update@1",
    ]);
    // The second model's migration is the module's 0002, named after gen's real plural.
    const migrations = join(member, "src/modules/help-desk/database/migrations");
    expect(readdirSync(migrations).toSorted()).toEqual([
      "0001-create-tickets.migration.ts",
      "0002-create-categories.migration.ts",
    ]);
    expect(readFileSync(join(migrations, "0002-create-categories.migration.ts"), "utf8")).toContain(
      'schema.create("categories"',
    );
    expect(
      readFileSync(join(member, "src/modules/help-desk/access/category.permissions.ts"), "utf8"),
    ).toContain("static readonly bulk_archive = Permission.L2;");
    const check = await generate(member, { check: true });
    expect(check.errors).toEqual([]);
    expect(check.changed).toEqual([]);
  });

  it("adds a tenant-owned model to a fresh --data service, whose example model stays valid", async () => {
    // `stackra new service --data` declares no @stackra/tenancy, and its example module holds the global `Note`.
    const plain = layService(
      "plain",
      LINKED.filter((name) => name !== "@stackra/tenancy"),
    );
    for (const file of serviceExampleModule({
      packageName: "@acme/service-plain",
    } as TemplateOptions))
      if (!file.path.includes("__tests__")) {
        mkdirSync(dirname(join(plain, file.path)), { recursive: true });
        writeFileSync(join(plain, file.path), file.content);
      }
    const { exitCode, result } = await make([
      "model",
      "Ticket",
      "--member",
      "plain",
      "--module",
      "notes",
      "--prefix",
      "tkt",
      "--field",
      "title:string:120",
    ]);
    // The generator added @stackra/tenancy, so gen now checks every model's scope: `Note` passes as global.
    expect({ output: result.gen?.output, codes: result.gen?.codes }).toEqual({
      output: expect.any(String),
      codes: [],
    });
    expect(exitCode).toBe(0);
    expect(JSON.parse(readFileSync(join(plain, "package.json"), "utf8"))).toMatchObject({
      dependencies: { "@stackra/tenancy": "catalog:stackra" },
    });
    const check = await generate(plain, { check: true });
    expect(check.errors).toEqual([]);
  });
});
