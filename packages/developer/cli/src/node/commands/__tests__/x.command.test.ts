/**
 * Stackra file contract:
 * Purpose: unit tests of `XCommand` (`stackra x <tool> -- args`): it runs the member's own `node_modules/.bin` copy
 *          first, else the workspace root's, exactly as typed in the directory it was typed in, prints that command
 *          line and exits with the tool's code; it refuses a tool the app has not installed (never looking above the
 *          workspace root), a path or a flag-like name, and the CLI itself judged by the file (any case, a link or a
 *          hard link to it, a shim that starts it), starting nothing; `--help` before `--` runs nothing (review M1, L6).
 * Boundary: test only; `runProcess` is replaced by a fake, so nothing starts. Temporary folders only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); amendment 2026-12-04 item A45 (rule 1 and open problem b).
 */
import { linkSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { runCommandForTest } from "@stackra/console/testing";
import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { XCommand } from "#node/commands/x.command";
import { runProcess } from "#node/functions/run-process.function";

vi.mock("#node/functions/run-process.function", () => ({ runProcess: vi.fn() }));

const spawn = vi.mocked(runProcess);
let outer: string;
let root: string;
let member: string;

/** Puts an executable-looking file at `<folder>/node_modules/.bin/<tool>` and returns its path. */
const install = (folder: string, tool: string, body = "#!/bin/sh\n"): string => {
  mkdirSync(join(folder, "node_modules", ".bin"), { recursive: true });
  const path = join(folder, "node_modules", ".bin", tool);
  writeFileSync(path, body);
  return path;
};

/** Runs `stackra x <args>` at the workspace root and returns its exit code and text. */
const x = async (...args: string[]) => {
  const result = await runCommandForTest([XCommand], ["x", ...args], { cwd: root });
  return { code: result.exitCode, text: `${result.stdout}${result.stderr}` };
};

beforeEach(() => {
  // A folder above the app holds a tool the app never installed: x must not reach it.
  outer = mkdtempSync(join(tmpdir(), "stackra-x-"));
  root = join(outer, "app");
  member = join(root, "services", "api");
  mkdirSync(member, { recursive: true });
  writeFileSync(join(root, "pnpm-workspace.yaml"), "packages:\n  - services/*\n");
  install(outer, "outside");
  spawn.mockReset().mockResolvedValue(0);
});

afterEach(() => {
  rmSync(outer, { recursive: true, force: true });
});

describe("XCommand", () => {
  it("runs the workspace root's pinned tool where it was typed, printing the line, with the tool's code", async () => {
    install(root, "oxfmt");
    spawn.mockResolvedValue(6);
    const result = await runCommandForTest([XCommand], ["x", "oxfmt", "--", "--check", "src"], {
      cwd: member,
    });
    expect(result.exitCode).toBe(6);
    expect(result.stdout).toContain("$ ../../node_modules/.bin/oxfmt --check src");
    expect(spawn).toHaveBeenCalledWith(
      {
        command: join(root, "node_modules", ".bin", "oxfmt"),
        args: ["--check", "src"],
        cwd: member,
      },
      expect.objectContaining({ inherit: true }),
    );
  });

  it("prefers the member's own copy, and takes the tool after -- too", async () => {
    install(root, "vitest");
    install(member, "vitest");
    await runCommandForTest([XCommand], ["x", "--", "vitest", "--help"], { cwd: member });
    expect(spawn).toHaveBeenCalledWith(
      { command: join(member, "node_modules", ".bin", "vitest"), args: ["--help"], cwd: member },
      expect.anything(),
    );
  });

  it("refuses a tool the app has not installed, even one above the workspace root", async () => {
    const result = await runCommandForTest([XCommand], ["x", "outside"], { cwd: member });
    expect(result.exitCode).toBe(1);
    expect(`${result.stdout}${result.stderr}`).toContain('"outside" is not installed in this app');
    expect(spawn).not.toHaveBeenCalled();
  });

  it("refuses a path and stackra itself, starting nothing", async () => {
    install(root, "stackra");
    const path = await runCommandForTest([XCommand], ["x", "../evil"], { cwd: root });
    expect(path.exitCode).toBe(2);
    const self = await runCommandForTest([XCommand], ["x", "stackra", "--", "deploy"], {
      cwd: root,
    });
    expect(self.exitCode).toBe(1);
    expect(`${self.stdout}${self.stderr}`).toContain("stackra x does not run stackra itself");
    expect(spawn).not.toHaveBeenCalled();
  });

  it("shows its own help for --help before -- and runs nothing", async () => {
    install(root, "oxfmt");
    const result = await runCommandForTest([XCommand], ["x", "oxfmt", "--help"], { cwd: root });
    expect(result.exitCode).toBe(0);
    expect(result.stdout).toContain("exactly as typed");
    expect(spawn).not.toHaveBeenCalled();
  });

  it("refuses a flag-like name as a usage error (L6)", async () => {
    install(root, "-rf");
    expect((await x("-rf")).code).toBe(2);
    expect(spawn).not.toHaveBeenCalled();
  });

  it("refuses the CLI by its file: any case, a link into @stackra/cli, a hard link, a shim (M1)", async () => {
    const stackra = install(root, "stackra");
    const entry = join(root, "node_modules", "@stackra", "cli", "dist", "stackra.mjs");
    mkdirSync(join(entry, ".."), { recursive: true });
    writeFileSync(entry, "// bin\n");
    symlinkSync(entry, join(root, "node_modules", ".bin", "sx"));
    linkSync(stackra, join(root, "node_modules", ".bin", "other"));
    install(
      root,
      "shim",
      '#!/bin/sh\nexec node "$basedir/../@stackra/cli/dist/stackra.mjs" "$@"\n',
    );
    for (const tool of ["Stackra", "STACKRA", "sx", "other", "shim"]) {
      const { code, text } = await x(tool, "--", "deploy");
      expect(code, tool).toBe(1);
      expect(text, tool).toContain("stackra x does not run stackra itself");
    }
    expect(spawn).not.toHaveBeenCalled();
  });
});
