/**
 * Stackra file contract:
 * Purpose: `createProcess(setup)`, the `ConsoleProcess` of one run: it runs each child in the run's working directory
 *          through the `ProcessRunner`, echoes its output dimmed to standard error only under `--verbose`, redacts
 *          the run's secret values from what it keeps (line by line, so a secret split across two output chunks is
 *          still redacted), throws a `CommandError` (the output as its detail) on a
 *          non-zero exit, and refuses an interactive child, naming it, when the run is not interactive. An `inherit`
 *          child shares the streams (stderr only under `--json`); an `inherit` or interactive child is refused while
 *          the run holds a secret value, since its output is not redacted.
 * Boundary: no terminal or environment test of its own: interactivity comes from the decided mode. Live output is
 *           held until its line ends (a newline), then redacted and passed on; the last unfinished line is passed on
 *           when the child exits. The kept output is redacted whole.
 * Runtime: isomorphic
 * Governing contract: STA-1966 spec FR-007, FR-028 and FR-029; ADR 0506 (amendment 2026-11-03); ADR 0147 (amendment
 *                     2026-12-09, STA-3957: line-buffered redaction).
 */
import type { ProcessRunner } from "#contracts/ports/process-runner.port";
import { CommandError } from "#core/errors/command-error.error";
import type { ConsoleMode } from "#core/types/console-mode.type";
import type { ConsoleProcess } from "#core/types/console-process.type";

/** A command line as the operator would type it. */
const commandLine = (command: string, args: readonly string[]) =>
  [command, ...args]
    .map((part) => (/^[\w./:=@-]+$/u.test(part) ? part : JSON.stringify(part)))
    .join(" ");

/** The child processes of one run. */
export function createProcess(setup: {
  /** The runner; without one every run is refused. */
  readonly runner?: ProcessRunner;
  readonly mode: ConsoleMode;
  readonly cwd: string;
  /** Raw output under `--verbose`. */
  readonly echo: (chunk: string) => void;
  /** Hides the run's secret values. */
  readonly redact: (text: string) => string;
  /** The run holds a secret value, so no child may share the streams unredacted. */
  readonly secret?: boolean;
}): ConsoleProcess {
  return {
    run: async (command, args, options = {}) => {
      const line = commandLine(command, args);
      if (options.interactive === true && !setup.mode.interactive)
        throw new CommandError(`"${line}" needs a terminal`, {
          why: "it asks for input or shows live progress, and this run is not interactive",
          fix: line,
        });
      // Under --json stdout carries the document alone, so a shared child writes to stderr.
      const inherit = options.inherit === true && setup.mode.json ? "stderr" : options.inherit;
      const shares = options.interactive === true || (inherit !== undefined && inherit !== false);
      if (shares && setup.secret === true)
        throw new CommandError(`"${line}" cannot share the terminal`, {
          why: "the run holds a secret value, and the output of a child that shares the terminal is not redacted",
        });
      if (setup.runner === undefined)
        throw new CommandError(`"${line}" cannot run: no process runner is bound`, {
          fix: "pass nodePorts() from @stackra/console/node, or a ProcessRunner in the ports",
        });
      // Output waits for its line to end, so a secret split across two chunks is redacted whole.
      let pending = "";
      const pass = (text: string): void => {
        if (text === "") return;
        const kept = setup.redact(text);
        if (setup.mode.verbose) setup.echo(kept);
        options.onOutput?.(kept);
      };
      const result = await setup.runner.run(command, args, {
        ...options,
        ...(inherit === undefined ? {} : { inherit }),
        cwd: options.cwd ?? setup.cwd,
        onOutput: (chunk) => {
          pending += chunk;
          const end = pending.lastIndexOf("\n");
          if (end === -1) return;
          pass(pending.slice(0, end + 1));
          pending = pending.slice(end + 1);
        },
      });
      // The last line, which ended without a newline.
      pass(pending);
      const output = setup.redact(result.output);
      if (result.code !== 0 && options.check !== false)
        throw new CommandError(`"${line}" failed with exit code ${result.code}`, {
          detail: output,
          ...(options.fix === undefined ? {} : { fix: options.fix }),
        });
      return { code: result.code, output };
    },
  };
}
