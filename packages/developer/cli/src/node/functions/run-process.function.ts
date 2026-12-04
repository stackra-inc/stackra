/**
 * Stackra file contract:
 * Purpose: `runProcess(run, io)`, starts one tool process and resolves with its exit code: with the terminal when
 *          `io.inherit`, otherwise with its output piped into `io`. Every `node_modules/.bin` from the tool's directory
 *          up (to `run.binsUpTo` when set) goes first on `PATH`, so the member's own pinned tools win.
 * Boundary: never uses a shell, so no argument is parsed as shell syntax; never reads or prints a secret. A tool that
 *           cannot start resolves 127 with the reason written to `io.err`. One still running past `run.timeoutMs` gets
 *           SIGTERM (SIGKILL 5 s later) and resolves 124, the `timeout` convention.
 * Runtime: node
 * Governing contract: ADR 0295 (decision 5); POSIX exit status 127 for a command that cannot run.
 */
import { spawn } from "node:child_process";
import { delimiter, dirname, join } from "node:path";

import type { CliIo } from "#node/types/cli-io.type";
import type { ToolRun } from "#node/types/tool-run.type";

/** `PATH` with every `node_modules/.bin` from `cwd` to `upTo` (default: the filesystem root) in front. */
function pathFrom(cwd: string, upTo?: string): string {
  const bins: string[] = [];
  for (let folder = cwd; ; folder = dirname(folder)) {
    bins.push(join(folder, "node_modules", ".bin"));
    if (folder === upTo || dirname(folder) === folder) break;
  }
  return [...bins, process.env["PATH"] ?? ""].join(delimiter);
}

/**
 * Runs `run` and resolves with its exit code.
 *
 * @param run - the program, its arguments and its directory.
 * @param io - where its output goes, unless it inherits the terminal.
 * @example
 * process.exitCode = await runProcess({ command: "vitest", args: ["run"], cwd: root }, PROCESS_IO);
 */
export function runProcess(run: ToolRun, io: CliIo): Promise<number> {
  return new Promise((resolve) => {
    // shortcut: no shell, so Windows `.cmd` shims do not start; add `shell: true` with quoting when Windows is supported.
    const child = spawn(run.command, [...run.args], {
      cwd: run.cwd,
      env: { ...process.env, ...run.env, PATH: pathFrom(run.cwd, run.binsUpTo) },
      stdio: io.inherit ? "inherit" : ["ignore", "pipe", "pipe"],
    });
    child.stdout?.setEncoding("utf8").on("data", io.out);
    child.stderr?.setEncoding("utf8").on("data", io.err);
    let settled = false;
    let timedOut = false;
    // A testbed probe that never answers (a box still booting keeps an SSH session open) must not stall its caller.
    const deadline =
      run.timeoutMs === undefined
        ? undefined
        : setTimeout(() => {
            timedOut = true;
            io.err(`stackra: ${run.command} gave no answer in ${run.timeoutMs} ms\n`);
            child.kill("SIGTERM");
            setTimeout(() => child.kill("SIGKILL"), 5000).unref();
          }, run.timeoutMs);
    // A spawn failure (no such program) emits `error` and then `close`; the first settle wins.
    child.on("error", (error) => {
      if (settled) return;
      settled = true;
      clearTimeout(deadline);
      io.err(`stackra: cannot start ${run.command}: ${error.message}\n`);
      resolve(127);
    });
    child.on("close", (code) => {
      if (settled) return;
      settled = true;
      clearTimeout(deadline);
      resolve(timedOut ? 124 : (code ?? 1));
    });
  });
}
