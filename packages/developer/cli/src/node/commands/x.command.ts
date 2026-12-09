/**
 * Stackra file contract:
 * Purpose: `XCommand`, `stackra x <tool> [-- arguments]`: the escape hatch of the front door. It runs one tool the app
 *          installed, by its bin name, from the app's own `node_modules/.bin` (the member's first, then up to the
 *          workspace root), so the version is the one the app pins; it prints the exact command line first and exits
 *          with the tool's own code. Flags for the tool go after `--` (`stackra x oxfmt -- --check src`), and so does a
 *          `--help` meant for the tool; `--help` before `--` is this command's help.
 * Boundary: it runs exactly what the user typed, in the directory it was typed in, and nothing else: no shell, no
 *           default arguments, no install. It refuses a name that is a path, a hidden file or a flag (`BIN_NAME`), a
 *           tool the app has not installed (it never falls back to `PATH`, a global install or a download), and a tool
 *           that is the Stackra CLI itself, judged by the file and not by the name typed (`isStackraBin`: `Stackra` on
 *           a case-insensitive disk, a link or a shim into an `@stackra/cli` package). A `.bin` entry that is a link is
 *           followed wherever it points, as the package manager made it. What it cannot refuse: an installed tool that
 *           starts other programs (a runner such as `cross-env` or `tsx`) can start any command, the CLI's included.
 *           So `x` is a general program runner: an agent's settings must treat `stackra x` as "ask" (A45 open problem
 *           b), and the agent guard, not this command, is what stops a deploy.
 * Runtime: node
 * Governing contract: amendment 2026-12-04 item A45 (rule 1: `x <tool>` runs any pinned tool; open problem b, agent
 *                     permissions); ADR 0506 (console command classes); ADR 0295 decision 5 (pinned tools);
 *                     front-door review of 2026-12-04 (M1, L6).
 */
import { relative } from "node:path";

import { Argument, Command, CommandError, UsageError, type CommandIo } from "@stackra/console";
import { List } from "@stackra/validation";

import { BIN_NAME } from "#node/front-door/constants/bin-name.constant";
import { findCliPackageRoot } from "#node/front-door/functions/find-cli-package-root.function";
import { findWorkspaceBin } from "#node/front-door/functions/find-workspace-bin.function";
import { isStackraBin } from "#node/front-door/functions/is-stackra-bin.function";
import { showCommand } from "#node/front-door/functions/show-command.function";
import { runProcess } from "#node/functions/run-process.function";
import { workspaceRoot } from "#node/functions/workspace-root.function";

/** Runs one tool the app installed, exactly as typed. */
export class XCommand extends Command({
  name: "x",
  description:
    "Run a tool this app installed (node_modules/.bin), exactly as typed; tool flags go after --",
  examples: ["stackra x oxfmt -- --check src", "stackra x tsc -- --version"],
  bin: true,
}) {
  /** The tool's bin name. */
  @Argument({ description: "The tool's name in node_modules/.bin (oxfmt, tsc, vitest)" })
  tool!: string;

  /** Everything for the tool. */
  @Argument({ description: "Arguments for the tool; write flags after --" })
  @List
  args: string[] = [];

  /** Finds the pinned tool, prints the command line and runs it. */
  async handle(io: CommandIo): Promise<number> {
    if (!BIN_NAME.test(this.tool))
      throw new UsageError(
        `"${this.tool}" is not a tool name`,
        "stackra x runs a tool by its name in node_modules/.bin, never a path",
      );
    // `stackra x stackra <command>` would reach a command that the app's permission rules deny under its own name. The
    // name is compared in any case first; the file found is then judged too (a link, a shim, a hard link).
    const self = new CommandError("stackra x does not run stackra itself", {
      why: "run the command by its own name, so the rules that allow, ask for or deny it still see it",
      fix: `stackra ${this.args.join(" ")}`.trim(),
    });
    if (this.tool.toLowerCase() === "stackra") throw self;
    const bin = findWorkspaceBin(this.tool, io.cwd);
    if (bin === undefined)
      throw new CommandError(`"${this.tool}" is not installed in this app`, {
        // No `fix`: the package that ships a bin is often named otherwise (`tsc` comes from `typescript`).
        why: `stackra x runs only the tools in node_modules/.bin between here and the workspace root (${workspaceRoot(io.cwd)}), so it never runs a version the app does not pin; add the package that provides it with pnpm add -D, or check the name`,
      });
    if (isStackraBin(bin, findCliPackageRoot())) throw self;
    // The printed line names the file that runs, relative to where the command was typed.
    io.stdout.write(`${showCommand(relative(io.cwd, bin), this.args)}\n`);
    return runProcess(
      { command: bin, args: this.args, cwd: io.cwd },
      {
        out: (text) => io.stdout.write(text),
        err: (text) => io.stderr.write(text),
        // Not a local MCP tool: the tool always shares the terminal or the CI log.
        inherit: true,
      },
    );
  }
}
