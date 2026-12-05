/**
 * Stackra file contract:
 * Purpose: unit tests of `runGenerator`, the generators behind the `generate_*` tools and `stackra make`: each kind's
 *          files equal the committed golden files (module README; model and migration, tenant-owned and global; an
 *          action with its shapes and new permissions class; a query keeping that class and typing its id with the
 *          model's prefix); a dry run writes nothing and returns one creation diff per file, a write creates the files
 *          and runs gen over the member, explaining each code gen printed from the catalogue; and every refusal leaves
 *          the repository untouched: bad names (`invalid_input`), an unknown member (`member_unknown`, naming the
 *          services there are), a member that is not a service, an existing file (`file_exists`), a path through a
 *          link (`path_escape`, for a linked member, module folder and permissions class), a permissions class that
 *          lacks the static (`permission_missing`, with the line to add), and a host with no table naming.
 * Boundary: test only; a throwaway repository in the OS temp directory, a fake gen runner and a plain-plural table
 *           naming. The golden files live in `__golden__/generators/` with a `.golden` suffix, so no tool reads them as
 *           code; `UPDATE_GOLDEN=1` rewrites them instead of comparing, and their diff is reviewed like code.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-3294 question 7 (golden fixtures; refusals for bad names, an
 *                     unknown member, existing files and path escape; dry run against write).
 */
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";

import { generatorText } from "#node/functions/generator-text.function";
import { runGenerator } from "#node/functions/run-generator.function";
import type { CommandOutcome } from "#node/types/command-outcome.type";
import type { GeneratorKind } from "#node/types/generator-kind.type";
import type { GeneratorResult } from "#node/types/generator-result.type";
import type { LocalRefusal } from "#node/types/local-refusal.type";

/** Where the golden files are, and whether this run rewrites them. */
const GOLDEN = fileURLToPath(new URL("./__golden__/generators/", import.meta.url));
const UPDATE = process.env["UPDATE_GOLDEN"] === "1";

let root: string;
let member: string;
let genCalls: string[];

/** A gen runner that records the member it ran on and answers `outcome`. */
const fakeGen =
  (outcome: CommandOutcome = { exitCode: 0, output: "wrote services/desk: 4 files\n" }) =>
  (memberRoot: string): Promise<CommandOutcome> => {
    genCalls.push(memberRoot);
    return Promise.resolve(outcome);
  };

/** A gen runner that records the member and answers after a short wait, so calls overlap. */
const slowGen = (memberRoot: string) =>
  new Promise<CommandOutcome>((resolve) => {
    genCalls.push(memberRoot);
    setTimeout(() => resolve({ exitCode: 0, output: "" }), 20);
  });

/** Gen's table naming, reduced to the plain plural these names take. */
const tableName = (module: string, className: string): string =>
  `${module}.${className.replaceAll(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase()}s`;

/** One catalogue row, as `refusalDocument().refusals` holds it. */
const REFUSALS: readonly LocalRefusal[] = [
  {
    code: "generated_dependency_missing",
    summary: "A generated file imports a package the member does not declare.",
    cause: "The wiring imports a package.",
    fix: "Add the package to dependencies.",
    docs: "https://docs.stackra.figentra.com/build/refusals#generated_dependency_missing",
    phase: "emit",
    severity: "refusal",
  },
];

/** Runs one generator in the throwaway repository. */
const run = (kind: GeneratorKind, input: Record<string, unknown>, gen = fakeGen()) =>
  runGenerator(kind, input, { root, tableName, gen, refusals: REFUSALS });

/** Every file under `folder`, relative and sorted. */
function filesUnder(folder: string, prefix = ""): string[] {
  if (!existsSync(folder)) return [];
  return readdirSync(folder, { withFileTypes: true })
    .flatMap((entry) =>
      entry.isDirectory()
        ? filesUnder(join(folder, entry.name), `${prefix}${entry.name}/`)
        : [`${prefix}${entry.name}`],
    )
    .toSorted();
}

/** Compares each created file with its golden copy, or rewrites the copy with `UPDATE_GOLDEN=1`. */
function expectGolden(result: GeneratorResult): void {
  for (const file of result.files) {
    if (file.status !== "create") continue;
    const golden = join(GOLDEN, `${file.path}.golden`);
    if (UPDATE) {
      mkdirSync(dirname(golden), { recursive: true });
      writeFileSync(golden, file.content);
    } else expect(file.content, file.path).toBe(readFileSync(golden, "utf8"));
  }
}

beforeEach(() => {
  genCalls = [];
  root = mkdtempSync(join(tmpdir(), "stackra-generators-"));
  member = join(root, "services", "desk");
  mkdirSync(member, { recursive: true });
  writeFileSync(
    join(member, "stackra.config.ts"),
    'import { ApiArea, defineService } from "@stackra/contracts";\n\nexport default defineService({ area: ApiArea.App });\n',
  );
  writeFileSync(
    join(member, "package.json"),
    JSON.stringify({
      name: "@acme/service-desk",
      dependencies: {
        "@stackra/actions": "catalog:stackra",
        "@stackra/contracts": "catalog:stackra",
        "@stackra/database": "catalog:stackra",
        "@stackra/iam": "catalog:stackra",
        "@stackra/model": "catalog:stackra",
        "@stackra/tenancy": "catalog:stackra",
        "@stackra/validation": "catalog:stackra",
      },
      imports: { "#modules/*": ["./src/modules/*"] },
    }),
  );
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

describe("runGenerator: the files of each kind", () => {
  it("writes a module, a tenant-owned model, an action and a query that equal the golden files", async () => {
    const module = await run("module", {
      member: "desk",
      name: "help-desk",
      description: "Tickets customers open and the replies they get.",
    });
    expect(module.ok).toBe(true);
    const model = await run("model", {
      member: "services/desk",
      module: "help-desk",
      name: "Ticket",
      prefix: "tkt",
      description: "A request a customer opened",
      fields: [
        { name: "title", type: "string", max: 120 },
        {
          name: "body",
          type: "string",
          max: 2000,
          optional: true,
          description:
            "The ticket's text as the customer wrote it, empty when the customer gave only a title for the ticket",
        },
        { name: "priority", type: "integer" },
        { name: "amount", type: "decimal", optional: true },
        { name: "urgent", type: "boolean" },
        { name: "dueAt", type: "date", optional: true },
      ],
    });
    expect(model.ok).toBe(true);
    const action = await run("action", {
      member: "desk",
      module: "help-desk",
      key: "ticket.create",
      fields: [{ name: "title", type: "string", max: 120 }],
    });
    expect(action.ok).toBe(true);
    const query = await run("query", { member: "desk", module: "help-desk", key: "ticket.get" });
    expect(query.ok).toBe(true);
    // The query keeps the permissions class the action created.
    expect(query.files.find((file) => file.path.endsWith(".permissions.ts"))?.status).toBe("keep");
    for (const result of [module, model, action, query]) expectGolden(result);
    expect(filesUnder(join(member, "src"))).toEqual([
      "modules/help-desk/README.md",
      "modules/help-desk/access/ticket.permissions.ts",
      "modules/help-desk/actions/create-ticket.action.ts",
      "modules/help-desk/database/migrations/0001-create-tickets.migration.ts",
      "modules/help-desk/models/ticket.model.ts",
      "modules/help-desk/queries/get-ticket.query.ts",
      "modules/help-desk/schemas/create-ticket-input.schema.ts",
      "modules/help-desk/schemas/create-ticket-output.schema.ts",
      "modules/help-desk/schemas/get-ticket-input.schema.ts",
      "modules/help-desk/schemas/get-ticket-output.schema.ts",
    ]);
    // Gen ran once per write, over the member.
    expect(genCalls).toHaveLength(4);
    expect(new Set(genCalls).size).toBe(1);
    expect(genCalls[0]?.endsWith(join("services", "desk"))).toBe(true);
  });

  it("writes a global model with the next migration number, and a custom action verb with its own static", async () => {
    mkdirSync(join(member, "src/modules/catalogue/database/migrations"), { recursive: true });
    writeFileSync(
      join(member, "src/modules/catalogue/database/migrations/0001-create-x.migration.ts"),
      "",
    );
    const model = await run("model", {
      member: "desk",
      module: "catalogue",
      name: "CountryRegion",
      prefix: "crg",
      tenancy: false,
      fields: [{ name: "name", type: "string" }],
    });
    expect(model.files.map((file) => file.path)).toEqual([
      "src/modules/catalogue/models/country-region.model.ts",
      "src/modules/catalogue/database/migrations/0002-create-country-regions.migration.ts",
    ]);
    const action = await run("action", {
      member: "desk",
      module: "catalogue",
      key: "country_region.archive",
    });
    expect(action.ok).toBe(true);
    for (const result of [model, action]) expectGolden(result);
  });

  it("makes a model tenant-owned by default, and global only when the call says so", async () => {
    mkdirSync(join(member, "src/modules/notes"), { recursive: true });
    const owned = await run("model", {
      member: "desk",
      module: "notes",
      name: "Note",
      prefix: "not",
      dryRun: true,
    });
    expect(owned.files.map((file) => file.path)).toEqual([
      "src/modules/notes/models/note.model.ts",
      "src/modules/notes/database/migrations/0001-create-notes.migration.ts",
    ]);
    expect(owned.files[0]?.content).toContain(
      'Model.with(HasPublicId("not"), BelongsToTenant, Timestamps)',
    );
    expect(owned.files[1]?.content).toContain("t.belongsToTenant();");
    const global = await run("model", {
      member: "desk",
      module: "notes",
      name: "Note",
      prefix: "not",
      tenancy: false,
      dryRun: true,
    });
    expect(global.files[0]?.content).toContain('Model.global(HasPublicId("not"), Timestamps)');
    expect(global.files[1]?.content).not.toContain("belongsToTenant");
  });

  it("adds @stackra/tenancy to a service that lacks it, in the plan and its diff, never a silent global", async () => {
    const manifest = `${JSON.stringify(
      {
        name: "@acme/service-desk",
        dependencies: { "@stackra/app": "^0.33.1", "@stackra/model": "^0.33.1", zod: "^4.0.0" },
      },
      null,
      2,
    )}\n`;
    writeFileSync(join(member, "package.json"), manifest);
    const plan = await run("model", {
      member: "desk",
      module: "notes",
      name: "Note",
      prefix: "not",
      createModule: true,
      dryRun: true,
    });
    expect(plan.files.map((file) => [file.path, file.status])).toEqual([
      ["src/modules/notes/README.md", "create"],
      ["package.json", "update"],
      ["src/modules/notes/models/note.model.ts", "create"],
      ["src/modules/notes/database/migrations/0001-create-notes.migration.ts", "create"],
    ]);
    expect(plan.files[1]?.diff).toBe(
      [
        "--- a/services/desk/package.json",
        "+++ b/services/desk/package.json",
        "@@ -3,6 +3,7 @@",
        '   "dependencies": {',
        '     "@stackra/app": "^0.33.1",',
        '     "@stackra/model": "^0.33.1",',
        '+    "@stackra/tenancy": "catalog:stackra",',
        '     "zod": "^4.0.0"',
        "   }",
        " }",
        "",
      ].join("\n"),
    );
    expect(plan.files[2]?.content).toContain("BelongsToTenant");
    expect(plan.notes[0]).toContain("package.json now declares @stackra/tenancy");
    // The write applies the same one-line change.
    const written = await run("model", {
      member: "desk",
      module: "notes",
      name: "Note",
      prefix: "not",
      createModule: true,
    });
    expect(written.ok).toBe(true);
    expect(JSON.parse(readFileSync(join(member, "package.json"), "utf8"))).toMatchObject({
      dependencies: { "@stackra/tenancy": "catalog:stackra" },
    });
  });

  it("notes the packages and the import alias a member lacks", async () => {
    writeFileSync(join(member, "package.json"), JSON.stringify({ name: "@acme/service-desk" }));
    mkdirSync(join(member, "src/modules/notes"), { recursive: true });
    const model = await run("model", {
      member: "desk",
      module: "notes",
      name: "Note",
      prefix: "not",
      tenancy: false,
      dryRun: true,
    });
    expect(model.notes).toEqual([
      "services/desk/package.json does not declare @stackra/database, @stackra/model, zod; add them to dependencies " +
        "(catalog:stackra in an app), then install.",
    ]);
    const query = await run("query", {
      member: "desk",
      module: "notes",
      key: "note.list",
      dryRun: true,
    });
    expect(query.notes).toHaveLength(2);
    expect(query.notes[1]).toContain('"#modules/*"');
  });

  it("runs calls on one member one at a time, so concurrent models take 0001 and 0002", async () => {
    mkdirSync(join(member, "src/modules/notes"), { recursive: true });
    const [first, second] = await Promise.all([
      run("model", { member: "desk", module: "notes", name: "Note", prefix: "not" }, slowGen),
      run("model", { member: "desk", module: "notes", name: "Tag", prefix: "tag" }, slowGen),
    ]);
    expect(first?.ok && second?.ok).toBe(true);
    expect(filesUnder(join(member, "src/modules/notes/database/migrations"))).toEqual([
      "0001-create-notes.migration.ts",
      "0002-create-tags.migration.ts",
    ]);
  });
});

describe("runGenerator: dry run against write", () => {
  it("plans and diffs without writing or running gen", async () => {
    const result = await run("action", {
      member: "desk",
      module: "help-desk",
      key: "ticket.update",
      createModule: true,
      dryRun: true,
    });
    expect(result).toMatchObject({ ok: true, dryRun: true, kind: "action", member: "desk" });
    expect(result.gen).toBeUndefined();
    expect(genCalls).toEqual([]);
    expect(filesUnder(member)).toEqual(["package.json", "stackra.config.ts"]);
    const input = result.files.find((file) => file.path.endsWith("update-ticket-input.schema.ts"));
    expect(input?.diff).toMatch(
      /^--- \/dev\/null\n\+\+\+ b\/services\/desk\/src\/modules\/help-desk\/schemas\/update-ticket-input\.schema\.ts\n@@ -0,0 \+1,\d+ @@\n\+\/\*\*\n/,
    );
    // Without a model in the module, the id is a bounded string.
    expect(input?.content).toContain("@Str({ max: 64 })\n  ticketId!: string;");
    expect(generatorText(result)).toContain("dry run, nothing written");
  });

  it("writes, runs gen, and explains each code gen printed from the catalogue", async () => {
    const output =
      "services/desk/.stackra/gen/wiring.ts error generated_dependency_missing @stackra/iam: not declared\n" +
      "  fix: add it\n" +
      "services/desk/src/x.ts:1:1 warning not_in_catalogue X: y\n";
    const result = await run(
      "query",
      { member: "desk", module: "help-desk", key: "ticket.list", createModule: true },
      fakeGen({ exitCode: 1, output }),
    );
    expect(result.ok).toBe(false);
    expect(result.refusal).toBeUndefined();
    expect(result.gen?.exitCode).toBe(1);
    expect(result.gen?.codes.map((entry) => entry.code)).toEqual([
      "generated_dependency_missing",
      "not_in_catalogue",
    ]);
    expect(result.gen?.codes[0]?.explanation).toContain("- Fix: Add the package to dependencies.");
    expect(result.gen?.codes[1]?.explanation).toContain("Unknown refusal code");
    // A list is named after the plural: `ListTicketsQuery` in `list-tickets.query.ts`.
    expect(existsSync(join(member, "src/modules/help-desk/queries/list-tickets.query.ts"))).toBe(
      true,
    );
    const text = generatorText(result);
    expect(text).toContain("written, gen did not pass");
    expect(text).toContain("$ stackra gen (services/desk)");
    expect(text).toContain("exit 1");
  });

  it("cuts a long gen output to its tail", async () => {
    const result = await run(
      "module",
      { member: "desk", name: "long", description: "Long." },
      fakeGen({ exitCode: 0, output: `${"x".repeat(25_000)}end\n` }),
    );
    expect(result.gen?.output.startsWith("… (5004 earlier characters cut)\n")).toBe(true);
    expect(result.gen?.output.endsWith("end\n")).toBe(true);
  });
});

/** Expects a refusal with `code`, nothing written and gen not run. */
const expectRefused = (result: GeneratorResult, code: string) => {
  expect(result).toMatchObject({ ok: false, files: [], refusal: { code } });
  expect(genCalls).toEqual([]);
  expect(generatorText(result)).toContain(`refused (${code})`);
};

describe("runGenerator: refusals leave the repository as it was", () => {
  it.each([
    // Reserved field names (review M2): trait columns, tenant and scope ids, prototype names, reserved words.
    ...[
      "createdAt",
      "updatedAt",
      "deletedAt",
      "tenantId",
      "scopeId",
      "version",
      "constructor",
      "__proto__",
      "class",
    ].map(
      (name) =>
        [
          "model",
          {
            member: "desk",
            module: "notes",
            name: "Note",
            prefix: "not",
            fields: [{ name, type: "string" }],
          },
        ] as const,
    ),
    [
      "action",
      {
        member: "desk",
        module: "notes",
        key: "note.create",
        fields: [{ name: "tenantId", type: "string" }],
      },
    ],
    // Lengths, names that would not compile, device names and non-printable descriptions (review L3, L4, L6, L7).
    ["module", { member: "desk", name: `a${"b".repeat(64)}`, description: "x" }],
    ["model", { member: "desk", module: "notes", name: `N${"o".repeat(64)}`, prefix: "not" }],
    ["model", { member: "desk", module: "notes", name: "Timestamps", prefix: "not" }],
    ["model", { member: "desk", module: "notes", name: "HasPublicId", prefix: "not" }],
    ["model", { member: "desk", module: "notes", name: "Con", prefix: "not" }],
    ["action", { member: "desk", module: "notes", key: "note.name" }],
    ["action", { member: "desk", module: "notes", key: "note.read" }],
    ["query", { member: "desk", module: "notes", key: "aux.get" }],
    ["module", { member: "desk", name: "con", description: "x" }],
    ["module", { member: "nul", name: "notes", description: "x" }],
    ["module", { member: "desk", name: "notes", description: "two\rlines" }],
    ["module", { member: "desk", name: "notes", description: "a\u2028b" }],
    ["module", { member: "desk", name: "notes", description: "<script>x</script>" }],
    ["model", { member: "desk", module: "notes", name: "Note", prefix: "not", tenancy: "global" }],
    ["module", { member: "desk", name: "Help_Desk", description: "x" }],
    ["module", { member: "../etc", name: "notes", description: "x" }],
    ["module", { member: "desk", name: "notes", description: "ends */ early" }],
    ["model", { member: "desk", module: "notes", name: "note", prefix: "not" }],
    ["model", { member: "desk", module: "notes", name: "Model", prefix: "not" }],
    ["model", { member: "desk", module: "notes", name: "Note", prefix: "n" }],
    [
      "model",
      {
        member: "desk",
        module: "notes",
        name: "Note",
        prefix: "not",
        fields: [{ name: "id", type: "string" }],
      },
    ],
    [
      "model",
      {
        member: "desk",
        module: "notes",
        name: "Note",
        prefix: "not",
        fields: [{ name: "a", type: "money" }],
      },
    ],
    ["action", { member: "desk", module: "notes", key: "Note.Create" }],
    ["action", { member: "desk", module: "notes", key: "note" }],
    ["query", { member: "desk", module: "notes", key: "note.get", extra: true }],
  ] as const)("refuses bad input to %s: %j", async (kind, input) => {
    expectRefused(await run(kind, input), "invalid_input");
    expect(filesUnder(member)).toEqual(["package.json", "stackra.config.ts"]);
  });

  it("refuses a missing input as invalid", async () => {
    const result = await runGenerator("module", undefined, { root });
    expect(result.refusal?.code).toBe("invalid_input");
    expect(result.member).toBe("");
  });

  it("refuses a model, action or query in a module that does not exist, naming the modules there are", async () => {
    mkdirSync(join(member, "src/modules/notes"), { recursive: true });
    mkdirSync(join(member, "src/modules/tags"), { recursive: true });
    const result = await run("model", {
      member: "desk",
      module: "note",
      name: "Note",
      prefix: "not",
    });
    expectRefused(result, "module_unknown");
    expect(result.refusal?.message).toBe(
      "services/desk has no module src/modules/note/; its modules: notes, tags.",
    );
    expect(existsSync(join(member, "src/modules/note"))).toBe(false);
    expectRefused(
      await run("query", { member: "desk", module: "note", key: "note.get" }),
      "module_unknown",
    );
    rmSync(join(member, "src"), { recursive: true });
    const none = await run("action", { member: "desk", module: "notes", key: "note.create" });
    expect(none.refusal?.message).toContain("it has no module yet");
  });

  it("refuses a package.json that is not JSON as a result, never by throwing", async () => {
    writeFileSync(join(member, "package.json"), "{ not json");
    expectRefused(
      await run("module", { member: "desk", name: "notes", description: "Notes." }),
      "member_unreadable",
    );
  });

  it("answers a file-system error while planning as plan_failed", async () => {
    mkdirSync(join(member, "src/modules/notes"), { recursive: true });
    // A module folder nobody may enter: listing its migrations fails with EACCES.
    chmodSync(join(member, "src/modules/notes"), 0o000);
    try {
      const result = await run("model", {
        member: "desk",
        module: "notes",
        name: "Note",
        prefix: "not",
      });
      expectRefused(result, "plan_failed");
      expect(result.refusal?.message).toContain("EACCES");
    } finally {
      chmodSync(join(member, "src/modules/notes"), 0o755);
    }
  });

  it("removes everything it made when a write fails part way", async () => {
    mkdirSync(join(member, "src/modules/notes/database"), { recursive: true });
    chmodSync(join(member, "src/modules/notes/database"), 0o555);
    try {
      const result = await run("model", {
        member: "desk",
        module: "notes",
        name: "Note",
        prefix: "not",
      });
      expectRefused(result, "write_failed");
      expect(result.refusal?.message).toContain("Nothing of this call was kept.");
      expect(filesUnder(join(member, "src"))).toEqual([]);
      expect(readdirSync(join(member, "src/modules/notes"))).toEqual(["database"]);
    } finally {
      chmodSync(join(member, "src/modules/notes/database"), 0o755);
    }
  });

  it("refuses an unknown member and names the services there are", async () => {
    const result = await run("module", { member: "billing", name: "notes", description: "Notes." });
    expectRefused(result, "member_unknown");
    expect(result.refusal?.fix).toBe("Name one of: desk.");
  });

  it("refuses an unknown member in a repository with no service", async () => {
    rmSync(join(root, "services"), { recursive: true });
    const result = await run("module", { member: "desk", name: "notes", description: "Notes." });
    expect(result.refusal?.fix).toContain("stackra new service");
  });

  it("refuses a member that is not a service", async () => {
    writeFileSync(join(member, "stackra.config.ts"), "export default defineApp({});\n");
    expectRefused(
      await run("module", { member: "desk", name: "notes", description: "Notes." }),
      "not_a_service",
    );
  });

  it("refuses an existing file, and never overwrites it", async () => {
    await run("module", { member: "desk", name: "notes", description: "Notes." });
    genCalls = [];
    writeFileSync(join(member, "src/modules/notes/README.md"), "mine\n");
    const result = await run("module", { member: "desk", name: "notes", description: "Notes." });
    expectRefused(result, "file_exists");
    expect(result.refusal?.message).toContain("src/modules/notes/README.md");
    expect(readFileSync(join(member, "src/modules/notes/README.md"), "utf8")).toBe("mine\n");
  });

  it("refuses a dangling link where a file would go", async () => {
    mkdirSync(join(member, "src/modules/notes"), { recursive: true });
    symlinkSync(join(root, "nowhere"), join(member, "src/modules/notes/README.md"));
    expectRefused(
      await run("module", { member: "desk", name: "notes", description: "Notes." }),
      "file_exists",
    );
    expect(existsSync(join(root, "nowhere"))).toBe(false);
  });

  it("refuses a module folder that is a link out of the member", async () => {
    const outside = mkdtempSync(join(tmpdir(), "stackra-outside-"));
    try {
      mkdirSync(join(member, "src/modules"), { recursive: true });
      symlinkSync(outside, join(member, "src/modules/notes"));
      const result = await run("model", {
        member: "desk",
        module: "notes",
        name: "Note",
        prefix: "not",
      });
      expectRefused(result, "path_escape");
      expect(readdirSync(outside)).toEqual([]);
    } finally {
      rmSync(outside, { recursive: true, force: true });
    }
  });

  it("refuses a file where a folder would go", async () => {
    mkdirSync(join(member, "src/modules/notes"), { recursive: true });
    writeFileSync(join(member, "src/modules/notes/models"), "");
    const result = await run("model", {
      member: "desk",
      module: "notes",
      name: "Note",
      prefix: "not",
    });
    expectRefused(result, "path_escape");
    expect(result.refusal?.message).toContain("not a folder");
  });

  it("refuses a member folder that is a link", async () => {
    const outside = mkdtempSync(join(tmpdir(), "stackra-outside-"));
    try {
      symlinkSync(outside, join(root, "services", "linked"));
      expectRefused(
        await run("module", { member: "linked", name: "notes", description: "Notes." }),
        "path_escape",
      );
    } finally {
      rmSync(outside, { recursive: true, force: true });
    }
  });

  it("refuses a services folder that resolves outside the repository", async () => {
    const outside = mkdtempSync(join(tmpdir(), "stackra-outside-"));
    try {
      mkdirSync(join(outside, "desk"));
      writeFileSync(join(outside, "desk", "stackra.config.ts"), "defineService({})");
      writeFileSync(join(outside, "desk", "package.json"), "{}");
      rmSync(join(root, "services"), { recursive: true });
      symlinkSync(outside, join(root, "services"));
      const result = await run("module", { member: "desk", name: "notes", description: "Notes." });
      expectRefused(result, "path_escape");
      expect(readdirSync(join(outside, "desk"))).toEqual(["package.json", "stackra.config.ts"]);
    } finally {
      rmSync(outside, { recursive: true, force: true });
    }
  });

  it("refuses a permissions class that is a link", async () => {
    mkdirSync(join(member, "src/modules/notes/access"), { recursive: true });
    writeFileSync(join(root, "elsewhere.ts"), "static readonly read = 1;");
    symlinkSync(
      join(root, "elsewhere.ts"),
      join(member, "src/modules/notes/access/note.permissions.ts"),
    );
    expectRefused(
      await run("query", { member: "desk", module: "notes", key: "note.get" }),
      "path_escape",
    );
  });

  it("refuses an action whose permissions class lacks its verb, naming the line to add", async () => {
    await run("query", { member: "desk", module: "notes", key: "note.get", createModule: true });
    genCalls = [];
    const result = await run("action", { member: "desk", module: "notes", key: "note.publish" });
    expectRefused(result, "permission_missing");
    expect(result.refusal?.fix).toBe(
      "Add `static readonly publish = Permission.L2;` to NotePermissions, then call again.",
    );
  });

  it("refuses a model when the host passed no table naming", async () => {
    const result = await runGenerator(
      "model",
      { member: "desk", module: "notes", name: "Note", prefix: "not" },
      { root, gen: fakeGen() },
    );
    expectRefused(result, "table_name_unavailable");
  });

  it("names no route when the host passed no table naming", async () => {
    const result = await runGenerator(
      "query",
      { member: "desk", module: "notes", key: "note.list", createModule: true, dryRun: true },
      { root },
    );
    // The header wraps its lines; read it as one sentence.
    expect(result.files[1]?.content.replaceAll(/\n \*\s+/g, " ")).toContain(
      "Its route follows the endpoint convention",
    );
  });
});
