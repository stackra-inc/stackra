/**
 * Stackra file contract:
 * Purpose: unit tests of the front-door task commands (`taskCommand` over `TASKS`, as `TASK_COMMANDS` registers
 *          them): each answers its name (and `install` its alias `i`), passes the words after `--` to the tool and
 *          exits with the tool's code; a flag before `--` is a usage error that runs nothing; `--help` shows the
 *          default command and runs nothing; and every root script of a created app (template `starter/minimal`
 *          at origin/main `20a177a`) has a `stackra` command that answers it.
 * Boundary: test only; `runProcess` is replaced by a fake, so nothing starts. Temporary folders only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); amendment 2026-12-04 items A45 (rule 1) and A51.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { readCommand } from "@stackra/console";
import { runCommandForTest } from "@stackra/console/testing";
import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { COMMANDS } from "#node/constants/commands.constant";
import { TASK_COMMANDS } from "#node/front-door/constants/task-commands.constant";
import { runProcess } from "#node/functions/run-process.function";

vi.mock("#node/functions/run-process.function", () => ({ runProcess: vi.fn() }));

const spawn = vi.mocked(runProcess);
let root: string;

/**
 * The root scripts of a created (`minimal`) app, read from the template at origin/main `20a177a`, and the
 * `stackra` command line that does the same work. `prepare` is pnpm's install hook, run by `stackra install`.
 */
const ROOT_SCRIPTS: Readonly<Record<string, string>> = {
  prepare: "install",
  dev: "dev",
  gen: "gen",
  "gen:check": "gen",
  build: "build",
  typecheck: "typecheck",
  lint: "lint",
  "lint:root": "lint:root",
  format: "format",
  "format:check": "format:check",
  spell: "spell",
  test: "test",
  "test:int": "test:int",
  "test:coverage": "test:coverage",
  "test:e2e": "test:e2e",
  clean: "clean",
  verify: "verify",
  validate: "validate",
  new: "new",
  structure: "structure",
  doctor: "doctor",
  "db:diff": "db:diff",
  "db:migrate": "db:migrate",
  "db:seed": "db:seed",
  "secrets:scan": "secrets-scan",
};

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "stackra-task-command-"));
  writeFileSync(join(root, "pnpm-workspace.yaml"), "packages:\n  - services/*\n");
  spawn.mockReset().mockResolvedValue(0);
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

describe("front-door task commands", () => {
  it("runs the task with the words after -- and exits with the tool's code", async () => {
    spawn.mockResolvedValue(4);
    mkdirSync(join(root, "node_modules", ".bin"), { recursive: true });
    writeFileSync(join(root, "node_modules", ".bin", "oxfmt"), "#!/bin/sh\n");
    const result = await runCommandForTest(
      TASK_COMMANDS,
      ["format", "--", "--threads", "2", "src"],
      {
        cwd: root,
      },
    );
    expect(result.exitCode).toBe(4);
    expect(result.stdout).toContain("$ oxfmt --write . --threads 2 src");
    expect(spawn).toHaveBeenCalledWith(
      {
        command: join(root, "node_modules", ".bin", "oxfmt"),
        args: ["--write", ".", "--threads", "2", "src"],
        cwd: root,
        binsUpTo: root,
      },
      expect.objectContaining({ inherit: true }),
    );
  });

  it("answers install and its alias i with pnpm install", async () => {
    for (const name of ["install", "i"]) {
      spawn.mockClear();
      expect((await runCommandForTest(TASK_COMMANDS, [name], { cwd: root })).exitCode).toBe(0);
      expect(spawn).toHaveBeenCalledWith(
        // pnpm installs node_modules, so it comes from the system PATH; nothing above the root goes on it.
        { command: "pnpm", args: ["install"], cwd: root, binsUpTo: root },
        expect.anything(),
      );
    }
  });

  it("refuses a tool flag before -- and runs nothing", async () => {
    const result = await runCommandForTest(TASK_COMMANDS, ["format", "--check"], { cwd: root });
    expect(result.exitCode).toBe(2);
    expect(spawn).not.toHaveBeenCalled();
  });

  it("shows the default command under --help and runs nothing", async () => {
    const result = await runCommandForTest(TASK_COMMANDS, ["test:int", "--help"], { cwd: root });
    expect(result.exitCode).toBe(0);
    expect(result.stdout).toContain("$ turbo run test:int");
    expect(spawn).not.toHaveBeenCalled();
  });

  it("answers every root script of a created app with a stackra command", () => {
    // Every entry of COMMANDS is a native command class now, so its name and aliases come from readCommand.
    const names = new Set(
      COMMANDS.flatMap((command) => {
        const structure = readCommand(command);
        return [structure.name, ...structure.aliases];
      }),
    );
    for (const [script, command] of Object.entries(ROOT_SCRIPTS))
      expect(names.has(command), `${script} -> stackra ${command}`).toBe(true);
  });
});
