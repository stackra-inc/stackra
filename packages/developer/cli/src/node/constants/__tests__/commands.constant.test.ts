/**
 * Stackra file contract:
 * Purpose: unit tests of `COMMANDS`: names are unique and cover what the template's scripts call today (and the
 *          registry item commands add and publish, ADR 0453), no
 *          Figentra-internal operation is present, and every command has help text.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0282 (decisions 3 and 4 and the packed-tarball enforcement).
 */
import { readCommand } from "@stackra/console";
import { describe, expect, it } from "@stackra/testing";

import { COMMANDS } from "#node/constants/commands.constant";

/** A command class's own name, or a legacy command's words joined with `:` as the console names them. */
const names = COMMANDS.map((command) =>
  typeof command === "function" ? readCommand(command).name : command.name.replaceAll(" ", ":"),
);

describe("COMMANDS", () => {
  it("has unique names, each with a summary and a usage that starts with its name", () => {
    expect(new Set(names).size).toBe(names.length);
    for (const command of COMMANDS) {
      if (typeof command === "function") continue;
      expect(command.summary.length).toBeGreaterThan(0);
      expect(command.usage.startsWith(`stackra ${command.name}`)).toBe(true);
    }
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
        "refusals",
        "doc-standard",
        "catalogue-completeness",
        "cycles",
        "app-native-deps",
        "duplicate-exports",
        "any-ratchet",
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

  it("holds no Figentra-internal operation", () => {
    for (const internal of ["linear", "bot", "merge", "secrets", "delegate", "spend"]) {
      expect(names.some((name) => name.split(":")[0] === internal)).toBe(false);
    }
  });
});
