/**
 * Stackra file contract:
 * Purpose: unit tests of `MakeCommand` on the console: a dry run prints the plan and a diff per file and writes
 *          nothing; `--field` values reach the generator (`name:type[:max][?]`); `--json` answers the generator's
 *          result as its data; a refusal (a module without a description, an unknown member, an existing file) exits
 *          1 and writes nothing; and a write runs gen over the member, whose failure on this bare workspace exits 1
 *          with gen's output in the result.
 * Boundary: test only; a throwaway workspace in the OS temp directory with one bare service (no installed packages),
 *           so only dry runs and refusals are checked here; `make.command.gen.test.ts` runs gen on real packages.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-3294 question 7.
 */
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { runCommandForTest } from "@stackra/console/testing";
import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";

import { MakeCommand } from "#node/commands/make.command";
import { parseFieldFlag } from "#node/functions/parse-field-flag.function";

let root: string;

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "stackra-make-"));
  writeFileSync(join(root, "pnpm-workspace.yaml"), 'packages:\n  - "services/*"\n');
  mkdirSync(join(root, "services", "desk"), { recursive: true });
  writeFileSync(
    join(root, "services", "desk", "stackra.config.ts"),
    "export default defineService({});\n",
  );
  writeFileSync(
    join(root, "services", "desk", "package.json"),
    '{ "name": "@acme/service-desk" }\n',
  );
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

const make = (args: string[]) => runCommandForTest([MakeCommand], ["make", ...args], { cwd: root });

describe("MakeCommand", () => {
  it("prints the plan and diffs of a dry run and writes nothing", async () => {
    const run = await make([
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
      "dueAt:date?",
      "--create-module",
      "--dry-run",
    ]);
    expect(run.exitCode).toBe(0);
    expect(run.stdout).toContain("generate_model desk: dry run, nothing written");
    expect(run.stdout).toContain(
      "create services/desk/src/modules/help-desk/models/ticket.model.ts",
    );
    expect(run.stdout).toContain(
      "create services/desk/src/modules/help-desk/database/migrations/0001-create-tickets.migration.ts",
    );
    expect(run.stdout).toContain("+  @Str({ max: 120 })\n+  title!: string;");
    expect(run.stdout).toContain("+  dueAt?: Date;");
    // Tenant-owned by default: the service lacks @stackra/tenancy, so the plan adds it.
    expect(run.stdout).toContain("update services/desk/package.json");
    expect(run.stdout).toContain('+  "dependencies": {');
    expect(run.stdout).toContain("BelongsToTenant");
    expect(existsSync(join(root, "services", "desk", "src"))).toBe(false);
  });

  it("answers the generator's result as the --json data", async () => {
    const run = await make([
      "query",
      "ticket.get",
      "--member",
      "desk",
      "--module",
      "help-desk",
      "--create-module",
      "--dry-run",
      "--json",
    ]);
    expect(run.exitCode).toBe(0);
    const data = (run.json as { data: { kind: string; files: { path: string; status: string }[] } })
      .data;
    expect(data.kind).toBe("query");
    expect(data.files.map((file) => file.path)).toEqual([
      "src/modules/help-desk/README.md",
      "src/modules/help-desk/queries/get-ticket.query.ts",
      "src/modules/help-desk/schemas/get-ticket-input.schema.ts",
      "src/modules/help-desk/schemas/get-ticket-output.schema.ts",
      "src/modules/help-desk/access/ticket.permissions.ts",
    ]);
  });

  it.each([
    [["module", "notes", "--member", "desk"], "invalid_input"],
    [["module", "notes", "--description", "Notes."], "invalid_input"],
    [["action", "Note.Create", "--member", "desk", "--module", "notes"], "invalid_input"],
    [["module", "notes", "--member", "billing", "--description", "Notes."], "member_unknown"],
  ])("refuses %j with %s and exits 1", async (args, code) => {
    const run = await make([...args, "--json"]);
    expect(run.exitCode).toBe(1);
    expect((run.json as { data: { refusal: { code: string } } }).data.refusal.code).toBe(code);
    expect(readdirSync(join(root, "services", "desk"))).toEqual([
      "package.json",
      "stackra.config.ts",
    ]);
  });

  it("writes a global model with --global, and refuses a missing module without --create-module", async () => {
    const global = await make([
      "model",
      "Region",
      "--member",
      "desk",
      "--module",
      "geo",
      "--prefix",
      "reg",
      "--global",
      "--create-module",
      "--dry-run",
    ]);
    expect(global.exitCode).toBe(0);
    expect(global.stdout).toContain("Model.global(HasPublicId(");
    expect(global.stdout).not.toContain("update services/desk/package.json");
    const missing = await make([
      "query",
      "region.get",
      "--member",
      "desk",
      "--module",
      "geo",
      "--json",
    ]);
    expect(missing.exitCode).toBe(1);
    expect((missing.json as { data: { refusal: { code: string } } }).data.refusal.code).toBe(
      "module_unknown",
    );
  });

  it("refuses an existing file", async () => {
    mkdirSync(join(root, "services", "desk", "src", "modules", "notes"), { recursive: true });
    writeFileSync(join(root, "services", "desk", "src", "modules", "notes", "README.md"), "mine\n");
    const run = await make(["module", "notes", "--member", "desk", "--description", "Notes."]);
    expect(run.exitCode).toBe(1);
    expect(run.stdout).toContain("refused (file_exists)");
  });

  it("writes, then exits 1 with gen's output when gen does not pass", async () => {
    const run = await make([
      "module",
      "notes",
      "--member",
      "desk",
      "--description",
      "Notes.",
      "--json",
    ]);
    expect(run.exitCode).toBe(1);
    const data = (run.json as { data: { ok: boolean; gen: { exitCode: number; output: string } } })
      .data;
    expect(data.ok).toBe(false);
    expect(data.gen.exitCode).toBe(1);
    expect(data.gen.output.length).toBeGreaterThan(0);
    expect(existsSync(join(root, "services", "desk", "src", "modules", "notes", "README.md"))).toBe(
      true,
    );
  });
});

describe("parseFieldFlag", () => {
  it.each([
    ["title:string:120", { name: "title", type: "string", max: 120 }],
    ["body:string:2000?", { name: "body", type: "string", max: 2000, optional: true }],
    ["dueAt:date?", { name: "dueAt", type: "date", optional: true }],
    ["count:integer:many", { name: "count", type: "integer", max: "many" }],
    ["bare", { name: "bare", type: "" }],
  ])("reads %s", (text, field) => {
    expect(parseFieldFlag(text)).toEqual(field);
  });
});
