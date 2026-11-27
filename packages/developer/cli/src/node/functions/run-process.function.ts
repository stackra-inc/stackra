/**
 * Stackra file contract:
 * Purpose: `runProcess(run, io)`, starts one tool process and resolves with its exit code: with the terminal when
 *          `io.inherit`, otherwise with its output piped into `io`. A run with a `filter` has its standard output and
 *          error piped through it line by line (`filterLines`) in either case, standard input staying the terminal's
 *          when `io.inherit`, so `stackra dev` can drop the service runtime's banner and keep everything else. A run
 *          with a `tee` always pipes its output, hands each chunk (each kept line, with a filter) to the io and to the
 *          tee, and keeps the terminal's input (and colour, through `FORCE_COLOR`, when this process writes to a
 *          terminal); a teed `screen` run on the terminal keeps the terminal's stdout too, so the tool still draws its
 *          interactive screen, and only its stderr is piped and teed. Every `node_modules/.bin` from the tool's directory up (to `run.binsUpTo` when set) goes first
 *          on `PATH`, so the member's own pinned tools win.
 * Boundary: never uses a shell, so no argument is parsed as shell syntax; never reads or prints a secret. A tool that
 *           cannot start resolves 127 with the reason written to `io.err`. One still running past `run.timeoutMs` gets
 *           SIGTERM (SIGKILL 5 s later) and resolves 124, the `timeout` convention. Messages name the run by its
 *           `label` when it has one, never by the program it starts (plan item A48).
 * Runtime: node
 * Governing contract: ADR 0295 (decision 5); POSIX exit status 127 for a command that cannot run; plan item A48
 *                     (2026-12-04 amendment, steps B and C).
 */
import { spawn } from "node:child_process";
import { delimiter, dirname, join } from "node:path";

import { filterLines } from "#node/functions/filter-lines.function";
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
  // The name the CLI's own messages use: a label keeps the program's (a vendor's) name out of them.
  const name = run.label ?? run.command;
  const tee = run.tee;
  // A teed tool on a terminal still prints in colour, as it would with the terminal itself.
  const colour =
    tee !== undefined &&
    io.inherit &&
    process.stdout.isTTY === true &&
    process.env["FORCE_COLOR"] === undefined &&
    process.env["NO_COLOR"] === undefined
      ? { FORCE_COLOR: "1" }
      : {};
  return new Promise((resolve) => {
    // shortcut: no shell, so Windows `.cmd` shims do not start; add `shell: true` with quoting when Windows is supported.
    const child = spawn(run.command, [...run.args], {
      cwd: run.cwd,
      env: { ...process.env, ...colour, ...run.env, PATH: pathFrom(run.cwd, run.binsUpTo) },
      // A filtered or teed run reads the terminal's input (prompts still get their answers) but its output is piped.
      stdio:
        run.filter === undefined && tee === undefined
          ? io.inherit
            ? "inherit"
            : ["ignore", "pipe", "pipe"]
          : // A screen tool (Expo, Wrangler) on a terminal keeps its stdout there, or it drops its interactive screen.
            io.inherit && run.screen === true
            ? ["inherit", "inherit", "pipe"]
            : [io.inherit ? "inherit" : "ignore", "pipe", "pipe"],
    });
    // What reaches the io reaches the tee too: with a filter, the dev log keeps the lines the terminal shows.
    const toOut = (text: string): void => {
      io.out(text);
      tee?.("stdout", text);
    };
    const toErr = (text: string): void => {
      io.err(text);
      tee?.("stderr", text);
    };
    if (run.filter === undefined) {
      child.stdout?.setEncoding("utf8").on("data", toOut);
      child.stderr?.setEncoding("utf8").on("data", toErr);
    } else {
      // One filter per stream: each keeps its own state, and lines of the two streams never mix mid-line.
      const out = filterLines(toOut, run.filter());
      const err = filterLines(toErr, run.filter());
      child.stdout?.setEncoding("utf8").on("data", out.push).on("end", out.end);
      child.stderr?.setEncoding("utf8").on("data", err.push).on("end", err.end);
    }
    let settled = false;
    let timedOut = false;
    // A testbed probe that never answers (a box still booting keeps an SSH session open) must not stall its caller.
    const deadline =
      run.timeoutMs === undefined
        ? undefined
        : setTimeout(() => {
            timedOut = true;
            io.err(`stackra: ${name} gave no answer in ${run.timeoutMs} ms\n`);
            child.kill("SIGTERM");
            setTimeout(() => child.kill("SIGKILL"), 5000).unref();
          }, run.timeoutMs);
    // A spawn failure (no such program) emits `error` and then `close`; the first settle wins.
    child.on("error", (error) => {
      if (settled) return;
      settled = true;
      clearTimeout(deadline);
      // Node's spawn message repeats the program (`spawn <program> ENOENT`), so a labelled run prints the code alone.
      const reason =
        run.label === undefined
          ? error.message
          : `${(error as NodeJS.ErrnoException).code ?? error.message} (run stackra doctor)`;
      io.err(`stackra: cannot start ${name}: ${reason}\n`);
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
