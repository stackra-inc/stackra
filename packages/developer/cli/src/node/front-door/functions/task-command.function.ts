/**
 * Stackra file contract:
 * Purpose: `taskCommand(task)`, the console command class of one front-door task (`stackra format`, `stackra
 *          test:int`, `stackra install`): it takes no option of its own, so anything meant for the tool goes after
 *          `--` (`stackra format -- src/`), and its run is `runTask`: print the command line, run the app's tool at the
 *          workspace root, exit with the tool's own code.
 * Boundary: builds a class only; `runTask` starts the program. A native console command (not passthrough), so
 *           `--help` before `--` is the console's and never starts the tool, and an unknown flag before `--` is a
 *           usage error (exit 2) that names the flag.
 * Runtime: node
 * Governing contract: amendment 2026-12-04 item A45 (rules 1 and 2); ADR 0506 (console command classes); ADR 0500
 *                     decision 7 (no new passthrough command).
 */
import { Argument, Command, type CommandClass, type CommandIo } from "@stackra/console";
import { List } from "@stackra/validation";

import { runTask } from "#node/front-door/functions/run-task.function";
import { showCommand } from "#node/front-door/functions/show-command.function";
import type { TaskDefinition } from "#node/front-door/types/task-definition.type";

/**
 * The command that runs `task`.
 *
 * @param task - the task, a `TASKS` entry.
 * @example
 * const FormatCommand = taskCommand(TASKS.find((task) => task.name === "format")!);
 */
export function taskCommand(task: TaskDefinition): CommandClass {
  // A class declaration, not an expression: the legacy field decorators of ADR 0005 apply only to declarations.
  class TaskCommand extends Command({
    name: task.name,
    description: task.summary,
    aliases: task.aliases ?? [],
    // The example shows the default command line, so `stackra help <task>` tells what runs before anything does.
    examples: [
      `stackra ${task.name} -- [arguments for the tool]`,
      showCommand(task.command, task.args),
    ],
    bin: true,
  }) {
    /** The words after `--`, given to the tool after its default arguments. */
    @Argument({ description: "Arguments for the tool, written after --" })
    @List
    args: string[] = [];

    /** Runs the task and returns the tool's exit code. */
    async handle(io: CommandIo): Promise<number> {
      return runTask(task.name, this.args, io.cwd, {
        out: (text) => io.stdout.write(text),
        err: (text) => io.stderr.write(text),
        // A task is never a local MCP tool, so it always runs from a terminal or a CI log: the tool shares them, and
        // its colours and prompts stay as the tool draws them.
        inherit: true,
      });
    }
  }
  return TaskCommand;
}
