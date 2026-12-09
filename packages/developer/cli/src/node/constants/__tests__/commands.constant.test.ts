/**
 * Stackra file contract:
 * Purpose: unit tests of `COMMANDS`: names are unique and cover what the template's scripts call today (and the
 *          registry item commands add and publish, ADR 0453), no
 *          Figentra-internal operation is present, and every command has help text. Each ported command (a class with
 *          a `body`) declares every option its body reads as a described field, and a run with every field given
 *          hands each of them to the body.
 * Boundary: test only; the bodies are stubbed, so no command runs a tool.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0282 (decisions 3 and 4 and the packed-tarball enforcement);
 *                     STA-2883 spec FR-001 and FR-002.
 */
import { readCommand } from "@stackra/console";
import type { CommandField } from "@stackra/console/contracts";
import { runCommandForTest } from "@stackra/console/testing";
import { describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { COMMANDS } from "#node/constants/commands.constant";
import type { CliCommand } from "#node/types/cli-command.type";

/** Every command as the console reads it: name, description and fields. */
const structures = COMMANDS.map((command) => readCommand(command));

/** Each command's name (`mcp:sync` for `stackra mcp sync`). */
const names = structures.map((structure) => structure.name);

/** The commands ported from a passthrough body (STA-2883): the class and the body it runs. */
const ported = COMMANDS.flatMap((command) => {
  const body = (command as { readonly body?: CliCommand }).body;
  return body === undefined ? [] : [{ command, body, structure: readCommand(command) }];
});

/** The console's own flags a class hands on to its body instead of declaring them (`--json`, `--verbose`). */
const CONSOLE_FLAGS = new Set(["json", "verbose"]);

/** The tokens that give `field` a value its checks accept. */
function tokensFor(field: CommandField): string[] {
  const value = field.choices?.[0] ?? (field.kind === "string" ? "x" : "1");
  if (field.role === "argument") return [value];
  if (field.kind !== "boolean") return [`--${field.flag}`, value];
  // A flag on by default is given by its negation (`--no-wait`), as a person turns it off.
  return [field.default === true ? `--no-${field.flag}` : `--${field.flag}`];
}

/** The body options `field` answers: its flag, or `no-<flag>` for a flag on by default. */
const answers = (field: CommandField) =>
  field.kind === "boolean" && field.default === true ? `no-${field.flag}` : field.flag;

describe("COMMANDS", () => {
  it("has unique names, each with a description", () => {
    expect(new Set(names).size).toBe(names.length);
    for (const structure of structures)
      expect(structure.description.length, structure.name).toBeGreaterThan(0);
  });

  // @covers sta-2883:FR-001
  it("ports the day-one commands from their passthrough bodies, each usage naming the command", () => {
    expect(ported.map(({ structure }) => structure.name).toSorted()).toEqual(
      [
        "build",
        "check",
        "code:check",
        "code:fix",
        "console",
        "db:diff",
        "db:seed",
        "deploy",
        "dev",
        "eas-preflight",
        "gates",
        "gen",
        "lint",
        "mcp",
        "mcp:exec",
        "new",
        "preview:serve",
        "seed-pack",
        "start",
        "test",
        "testbed",
        "typecheck",
        "validate",
        "verify",
      ].toSorted(),
    );
    for (const { body, structure } of ported) {
      expect(body.name.replaceAll(" ", ":"), structure.name).toBe(structure.name);
      expect(body.usage.startsWith(`stackra ${body.name}`), structure.name).toBe(true);
    }
  });

  // @covers sta-2883:FR-002
  it("declares every option a body reads as a described field of its command", () => {
    for (const { body, structure } of ported) {
      const fields = [...structure.arguments, ...structure.options];
      for (const field of fields)
        expect(field.description ?? "", `${structure.name} ${field.flag}`).not.toBe("");
      const declared = new Set(structure.options.map(answers));
      for (const option of Object.keys(body.options ?? {}))
        // The console's own flags (`--json`, `--verbose`) are handed on by the class (`testbed`, `check`, `dev`).
        if (!CONSOLE_FLAGS.has(option))
          expect(declared, `${structure.name} --${option}`).toContain(option);
    }
  });

  // @covers sta-2883:FR-001
  it("hands every option and argument the line gives to the body", async () => {
    for (const { command, body, structure } of ported) {
      const run = vi.spyOn(body, "run").mockResolvedValue(0);
      const argv = [
        structure.name,
        ...structure.arguments.flatMap(tokensFor),
        ...structure.options.flatMap(tokensFor),
      ];
      const result = await runCommandForTest([command], argv, { cwd: "/work" });
      expect(`${result.exitCode} ${result.stderr}`, argv.join(" ")).toBe("0 ");
      const context = run.mock.calls[0]?.[0];
      run.mockRestore();
      expect(context, argv.join(" ")).toBeDefined();
      for (const option of Object.keys(body.options ?? {}))
        if (!CONSOLE_FLAGS.has(option))
          expect(context?.values[option], `${structure.name} --${option}`).toBeDefined();
      const given = structure.arguments.flatMap(tokensFor);
      expect([...(context?.positionals ?? []), ...(context?.rest ?? [])], structure.name).toEqual(
        given,
      );
    }
  });

  // @covers sta-2883:FR-001
  it("hands the console's --verbose and the words after -- to the dev body (A45, A48)", async () => {
    const dev = ported.find(({ structure }) => structure.name === "dev");
    expect(dev).toBeDefined();
    if (dev === undefined) return;
    const run = vi.spyOn(dev.body, "run").mockResolvedValue(0);
    const result = await runCommandForTest(
      [dev.command],
      ["dev", "--verbose", "--", "--filter=api"],
      {
        cwd: "/work",
      },
    );
    const context = run.mock.calls[0]?.[0];
    run.mockRestore();
    expect(result.exitCode).toBe(0);
    expect(context?.values["verbose"]).toBe(true);
    expect([...(context?.positionals ?? []), ...(context?.rest ?? [])]).toEqual(["--filter=api"]);
  });

  it("covers the template's gen, member tool, mcp and agents scripts", () => {
    for (const name of [
      "gen",
      "dev",
      "build",
      "start",
      "typecheck",
      "test",
      "lint",
      "ls",
      "mcp",
      "mcp:sync",
    ]) {
      expect(names).toContain(name);
    }
    expect(names).toEqual(
      expect.arrayContaining([
        "mcp:exec",
        "agents:setup",
        "agents:sync",
        "agents:check",
        "spec:gate",
        "spec:trace",
        "db:migrate",
        "db:rollback",
        "db:seed",
        "db:diff",
        "new",
        "seed-pack",
        "settings:diff",
        "settings:apply",
        "search:reindex",
        "search:status",
        "audit:verify",
        "ops:bootstrap-operator",
        "smoke",
        "promote",
        "add",
        "publish",
        "testbed",
        "consumer-gate",
      ]),
    );
  });

  it("covers the repository commands moved from tools/scripts", () => {
    expect(names).toEqual(
      expect.arrayContaining([
        "doctor",
        "eas-preflight",
        "structure",
        "architecture-map",
        "doc-standard",
        "catalogue-completeness",
        "cycles",
        "app-native-deps",
        "duplicate-exports",
        "any-ratchet",
        "error-ratchet",
        "row-security-declarations",
        "duplication",
        "skill-licences",
      ]),
    );
  });

  it("registers check and the check aliases products already call (validate, verify, code:check, code:fix)", () => {
    expect(names).toEqual(
      expect.arrayContaining(["check", "validate", "verify", "code:check", "code:fix"]),
    );
  });

  // @covers sta-2883:FR-001
  it("describes --os of dev and build as a template checkout, with no Figentra names in their help", () => {
    for (const name of ["dev", "build"]) {
      const structure = structures.find((found) => found.name === name);
      const os = structure?.options.find((option) => option.property === "os");
      expect(os?.description, name).toMatch(/template checkout/);
      const help = [
        structure?.description ?? "",
        ...(structure?.examples ?? []),
        ...(structure?.options ?? []).map((option) => option.description ?? ""),
      ].join("\n");
      expect(help, name).not.toMatch(/figentra/i);
    }
  });

  it("holds no Figentra-internal operation", () => {
    for (const internal of ["linear", "bot", "merge", "secrets", "delegate", "spend"]) {
      expect(names.some((name) => name.split(":")[0] === internal)).toBe(false);
    }
  });
});
