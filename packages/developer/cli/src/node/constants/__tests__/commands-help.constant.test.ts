/**
 * Stackra file contract:
 * Purpose: the A28 test over every command of `COMMANDS`: `stackra <command> --help` and `stackra help <command>` exit
 *          0 with the command's description, never run the command (each native `handle` and legacy `run` is a spy
 *          that must stay uncalled) and start no process (every `node:child_process` start is recorded and must stay
 *          empty, so no `mise`, `pnpm` or tool can run); and the root page (`stackra`, `--help`, `help`) groups
 *          Tasks, Tools and Project, lists every task wrapper and `x`, and never names the engine. The hidden commands
 *          are listed by name (the retired `spec:gate` and `spec:trace` notices, kept hidden for one release, and
 *          `encore:prepare`, whose name carries the engine's), and its help, its `--help` and a near miss's suggestion
 *          never name the engine beyond the command name itself (review L8).
 * Boundary: test only; nothing runs: the spies replace every command body, and the process starts are recorded
 *           before they would happen.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); amendment 2026-12-04 items A28 (help never starts a command) and
 *                     A45 (the grouped front door, no engine name); ADR 0506.
 */
import * as childProcess from "node:child_process";

import { readCommand, type CommandClass } from "@stackra/console";
import { describe, expect, it } from "@stackra/testing";
import { vi, type MockInstance } from "vitest";

import { COMMANDS } from "#node/constants/commands.constant";
import { TASKS } from "#node/front-door/constants/tasks.constant";
import { captureIo } from "#node/functions/capture-io.function";
import { runCli } from "#node/functions/run-cli.function";
import type { CliCommand } from "#node/types/cli-command.type";

// Every way to start a process records the call (and still works, so an import-time use is not broken by the test).
vi.mock("node:child_process", async (importOriginal) => {
  const real = await importOriginal<typeof childProcess>();
  return {
    ...real,
    spawn: vi.fn(real.spawn),
    spawnSync: vi.fn(real.spawnSync),
    exec: vi.fn(real.exec),
    execSync: vi.fn(real.execSync),
    execFile: vi.fn(real.execFile),
    execFileSync: vi.fn(real.execFileSync),
    fork: vi.fn(real.fork),
  };
});

/** The recorded process starts. */
const starts = (): unknown[] =>
  [
    childProcess.spawn,
    childProcess.spawnSync,
    childProcess.exec,
    childProcess.execSync,
    childProcess.execFile,
    childProcess.execFileSync,
    childProcess.fork,
  ].flatMap((fn): unknown[] => (fn as unknown as MockInstance).mock.calls);

/** A legacy command's run, replaced by a spy. */
const legacyRun = vi.fn(async () => 0);

/** The spies on the native commands' `handle`, by command name. */
const handles = new Map<string, MockInstance>();

/** COMMANDS with every body a spy: native `handle` spied on its prototype, legacy `run` replaced. */
const commands = COMMANDS.map((command) => {
  if (typeof command === "function") {
    const prototype = (command as CommandClass).prototype as { handle: () => unknown };
    handles.set(readCommand(command).name, vi.spyOn(prototype, "handle"));
    return command;
  }
  return { ...(command as CliCommand), run: legacyRun };
});

/** Each command's console name and description. */
const entries = COMMANDS.map((command) =>
  typeof command === "function"
    ? { name: readCommand(command).name, description: readCommand(command).description }
    : { name: command.name.replaceAll(" ", ":"), description: command.summary },
);

describe("--help on every command (A28)", () => {
  it("exits 0 with the description, runs no command and starts no process", async () => {
    vi.clearAllMocks();
    for (const { name, description } of entries) {
      for (const args of [
        [name, "--help"],
        ["help", name],
      ]) {
        const { io, output } = captureIo();
        const code = await runCli(args, io, { cwd: "/nowhere", commands });
        expect(code, `stackra ${args.join(" ")}`).toBe(0);
        expect(output(), `stackra ${args.join(" ")}`).toContain(description);
      }
    }
    expect(legacyRun).not.toHaveBeenCalled();
    for (const [name, handle] of handles) expect(handle, name).not.toHaveBeenCalled();
    expect(starts()).toEqual([]);
  });
});

describe("the root help page (A45)", () => {
  it("groups Tasks, Tools and Project, lists every task and x, and never names the engine", async () => {
    for (const args of [[], ["--help"], ["-h"], ["help"]]) {
      const { io, output } = captureIo();
      expect(await runCli(args, io, { cwd: "/nowhere", commands })).toBe(0);
      const page = output();
      const tasks = page.indexOf("\nTasks:\n");
      const tools = page.indexOf("\nTools:\n");
      const project = page.indexOf("\nProject:\n");
      expect(tasks).toBeGreaterThan(-1);
      expect(tools).toBeGreaterThan(tasks);
      expect(project).toBeGreaterThan(tools);
      for (const task of TASKS) expect(page).toContain(`\n  ${task.name}`);
      expect(page).toContain("\n  x ");
      expect(page).toContain("\n  install, i ");
      // The project lifecycle reads in order under Project: create a workspace, then upgrade it (ADR 0199 d2).
      expect(page.indexOf("\n  create ")).toBeGreaterThan(project);
      expect(page.indexOf("\n  upgrade ")).toBeGreaterThan(page.indexOf("\n  create "));
      expect(page.indexOf("\n  upgrade ")).toBeLessThan(page.indexOf("\n  new "));
      expect(page).not.toMatch(/encore/iu);
    }
    expect(starts()).toEqual([]);
  });
});

describe("the engine stays off the surface (A45, review L8)", () => {
  it("hides the one command whose name carries the engine's, besides the retired spec notices", () => {
    const hidden = COMMANDS.filter(
      (command) => typeof command === "function" && readCommand(command).hidden,
    ).map((command) => readCommand(command as CommandClass).name);
    // `spec gate` and `spec trace` only print that the spec gate is retired (0.34.0, kept for one release), hidden
    // from help like the engine's command; they name no engine.
    expect(hidden).toEqual(["spec:gate", "spec:trace", "encore:prepare"]);
  });

  it("describes encore:prepare without naming the engine, and never suggests it", async () => {
    for (const args of [
      ["help", "encore:prepare"],
      ["encore:prepare", "--help"],
    ]) {
      const { io, output } = captureIo();
      expect(await runCli(args, io, { cwd: "/nowhere", commands })).toBe(0);
      expect(output().replaceAll("encore:prepare", "")).not.toMatch(/encore/iu);
    }
    const { io, output } = captureIo();
    expect(await runCli(["encore:prep"], io, { cwd: "/nowhere", commands })).not.toBe(0);
    expect(output()).not.toContain("encore:prepare");
    expect(starts()).toEqual([]);
  });
});
