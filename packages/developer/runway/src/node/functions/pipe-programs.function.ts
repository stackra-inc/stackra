/**
 * Stackra file contract:
 * Purpose: `pipePrograms(first, second)`, runs two programs with the first's standard output piped into the second's
 *          standard input, as `first | second` would, with no shell: a Compose deploy streams its folders to its host
 *          this way (`tar -c … | ssh … tar -x`, STA-3273), so nothing is staged on disk and no path passes a shell
 *          here.
 * Boundary: no shell. Each program's standard error is kept, at most 64 KB, for the error; the second's standard
 *           output is read and dropped. Resolves when both exit 0; rejects naming each program that failed and what it
 *           printed on standard error, and kills both when either cannot start.
 * Runtime: node
 * Governing contract: ADR 0352 (decision 3); ADR 0173 (no secret is an argument); STA-3273.
 */
import { spawn } from "node:child_process";
import type { ChildProcess, StdioOptions } from "node:child_process";

import type { PipedProgram } from "#node/types/piped-program.type";

/** The most standard error kept per program for the error. */
const MAX_STDERR = 64 * 1024;

/** Starts `program` with `stdio`, in its folder, with its variables over the inherited environment. */
function start(program: PipedProgram, stdio: StdioOptions): ChildProcess {
  return spawn(program.command, [...program.args], {
    cwd: program.cwd,
    ...(program.env === undefined ? {} : { env: { ...process.env, ...program.env } }),
    stdio,
  });
}

/**
 * Runs `first | second`.
 *
 * @param first - the program whose standard output is read.
 * @param second - the program whose standard input it is written to.
 * @throws Error naming each program that exited with an error or could not start, with its standard error.
 * @example
 * await pipePrograms(
 *   { command: "tar", args: ["-cf", "-", "-C", "/work/acme/.stackra", "build/app"] },
 *   { command: "ssh", args: [...ssh, "tar -xf - -C /srv/stackra/acme"] },
 * );
 */
export function pipePrograms(first: PipedProgram, second: PipedProgram): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    const left = start(first, ["ignore", "pipe", "pipe"]);
    const right = start(second, ["pipe", "pipe", "pipe"]);
    const sides = [
      { program: first, child: left, stderr: "" },
      { program: second, child: right, stderr: "" },
    ];
    const failures: string[] = [];
    let open = sides.length;
    let settled = false;
    const finish = (): void => {
      if (settled) return;
      settled = true;
      if (failures.length === 0) resolve();
      else reject(new Error(failures.join("; ")));
    };
    /** Keeps `side`'s standard error and records how it ends; both ending settles the pipe. */
    const watch = (side: (typeof sides)[number]): void => {
      side.child.stderr?.setEncoding("utf8").on("data", (chunk: string) => {
        side.stderr = (side.stderr + chunk).slice(-MAX_STDERR);
      });
      side.child.on("error", (error) => {
        failures.push(`${side.program.command} could not start: ${error.message}`);
        left.kill();
        right.kill();
        finish();
      });
      side.child.on("close", (code, signal) => {
        if (code !== 0) {
          const detail = side.stderr.trim();
          failures.push(
            `${side.program.command} ${side.program.args[0] ?? ""} exited with ${code ?? signal ?? "nothing"}${detail === "" ? "" : `: ${detail}`}`,
          );
        }
        open -= 1;
        if (open === 0) finish();
      });
    };
    for (const side of sides) watch(side);
    // The second program's output is not needed; it is read so a full pipe never stalls it.
    right.stdout?.resume();
    // A write after the second program exited (EPIPE) is reported by its exit code, not here.
    right.stdin?.on("error", () => undefined);
    if (left.stdout !== null && right.stdin !== null) left.stdout.pipe(right.stdin);
  });
}
