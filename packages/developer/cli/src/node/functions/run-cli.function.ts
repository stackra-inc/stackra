/**
 * Stackra file contract:
 * Purpose: `runCli(args, io, options?)`, the command core of `stackra`: a `@stackra/console` run (ADR 0506) over the
 *          command classes, run inside `CLI_RUNTIME_STORE` with this run's `CliRuntime` (its tools take the terminal
 *          only when `io.inherit`; `context.cli` runs the same commands from the same folder).
 *          The console routes (help, `help <command>`, unknown names with the closest, `completion`), renders errors
 *          (each with a docs link: the error's, the command's, else the troubleshooting page) and exits 0 success, 1
 *          failure, 2 usage. The root help page (`stackra`, `--help`, `help`) is the front door's grouped page
 *          (`renderRootHelp`, A45), fitted to the workspace (`unlistedCommand`; `--all` lists every command). A name
 *          none of the commands takes may be a member's own console command (`topLevelMemberCommands`):
 *          `stackra db:status --json` runs it in its member, as `stackra console <member> db:status -- --json` does,
 *          and the console's list shows them under a heading per member. The binary and the local MCP both call it,
 *          so a person and an assistant pass the same commands and gates.
 * Boundary: never exits the process and never throws; every error is written to `io.err` and becomes an exit code.
 *           `io.inherit` false (the MCP, a pipe) counts as no terminal, so nothing prompts or animates.
 * Runtime: node
 * Governing contract: ADR 0282 (decisions 3 and 5); ADR 0083 (the `stackra` binary); ADR 0506 (decision 6); STA-1966;
 *                     STA-2883; STA-2872; STA-2891; amendment 2026-12-04 item A45; STA-2888.
 */
import { createConsole } from "@stackra/console";
import { nodePorts } from "@stackra/console/node";

import { CLI_RUNTIME_STORE } from "#node/constants/cli-runtime-store.constant";
import { COMMANDS } from "#node/constants/commands.constant";
import { TROUBLESHOOTING_DOCS } from "#node/constants/troubleshooting-docs.constant";
import { isRootHelp } from "#node/front-door/functions/is-root-help.function";
import { renderRootHelp } from "#node/front-door/functions/render-root-help.function";
import { unlistedCommand } from "#node/front-door/functions/unlisted-command.function";
import { cliVersion } from "#node/functions/cli-version.function";
import { topLevelMemberCommands } from "#node/functions/top-level-member-commands.function";
import type { CliCommands } from "#node/types/cli-commands.type";
import type { CliIo } from "#node/types/cli-io.type";
import type { CliRuntime } from "#node/types/cli-runtime.type";

/**
 * Runs one `stackra` command line and resolves with its exit code.
 *
 * @param args - the command line without the program name.
 * @param io - where the command writes.
 * @param options - `cwd` (default: the working directory) and `commands` (default: `COMMANDS`).
 * @example
 * process.exitCode = await runCli(process.argv.slice(2), PROCESS_IO);
 */
export async function runCli(
  args: readonly string[],
  io: CliIo,
  options: { readonly cwd?: string; readonly commands?: CliCommands } = {},
): Promise<number> {
  const commands = options.commands ?? COMMANDS;
  const cwd = options.cwd ?? process.cwd();
  // A45: the bare `stackra`, `--help` and `help` show the front door's grouped page (tasks, tools, project); it reads
  // declarations only, so it never starts a command (A28). Every other line, `--help --json` included, is the console's.
  // The page fits the workspace (STA-2872): what it does not use is counted on the last line, and `--all` lists it.
  if (isRootHelp(args)) {
    io.out(
      renderRootHelp(commands, cliVersion(), {
        unlisted: unlistedCommand(cwd),
        all: args.includes("--all"),
      }),
    );
    return 0;
  }
  const runtime: CliRuntime = {
    inherit: io.inherit,
    cli: (next, nextIo, from) => runCli(next, nextIo, { cwd: from, commands }),
  };
  const ports = nodePorts();
  const app = createConsole({
    name: "stackra",
    version: cliVersion(),
    docs: TROUBLESHOOTING_DOCS,
    commands: [...commands, ...topLevelMemberCommands(args, cwd, commands)],
  });
  return CLI_RUNTIME_STORE.run(runtime, () =>
    app.run(args, {
      ...ports,
      cwd,
      stdout: { write: io.out },
      stderr: { write: io.err },
      stdoutIsTTY: io.inherit && ports.stdoutIsTTY,
      stdinIsTTY: io.inherit && ports.stdinIsTTY,
    }),
  );
}
