/**
 * Stackra file contract:
 * Purpose: `resolveTask(name, root)`, the program and arguments one task runs in the app at `root`: for a wrapper task
 *          (a `TASKS` entry answered by its own front-door command), the app's own `package.json`
 *          `stackra.tasks.<name>` when it sets one (a list of words, the program first, as
 *          `["biome", "format", "--write", "."]`); else the built-in default from `TASKS`. Says which one it chose.
 * Boundary: reads the root `package.json` only; a missing or unreadable file means "no override". The override is read
 *           for wrapper names only: `build`, `typecheck`, `lint` and `test` at the root always run their `TASKS`
 *           default, and a name that is not a task (`start`, `dev`, `deploy`) has no override at all. An override's
 *           program must be a plain tool name (`BIN_NAME`): never a path, never `stackra` in any case, never a shell,
 *           `env` or a script runner (`REFUSED_TASK_PROGRAMS`); `runTask` then finds it in the app's own
 *           `node_modules/.bin` only. A malformed or refused override is a `CliUsageError`, never guessed at. No shell
 *           parses the words.
 * Runtime: node
 * Governing contract: amendment 2026-12-04 item A45 rule 2 (the tool behind a task is a built-in default an app can
 *                     override; this is also where the engine name leaves the surface); front-door review of
 *                     2026-12-04 (H1).
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { CliUsageError } from "#node/errors/cli-usage.error";
import { BIN_NAME } from "#node/front-door/constants/bin-name.constant";
import { REFUSED_TASK_PROGRAMS } from "#node/front-door/constants/refused-task-programs.constant";
import { TASKS } from "#node/front-door/constants/tasks.constant";
import type { ResolvedTask } from "#node/front-door/types/resolved-task.type";

/** The `stackra.tasks` object of the root `package.json`, or undefined when there is none. */
function appTasks(root: string): Readonly<Record<string, unknown>> | undefined {
  let manifest: unknown;
  try {
    manifest = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
  } catch {
    // No package.json (a bare folder) or one that does not parse: the built-in tasks apply.
    return undefined;
  }
  const stackra = (manifest as { stackra?: { tasks?: unknown } } | null)?.stackra;
  const tasks = stackra?.tasks;
  return typeof tasks === "object" && tasks !== null
    ? (tasks as Record<string, unknown>)
    : undefined;
}

/** The override's words, checked: a list of non-empty words whose first is a tool name a task may run. */
function checkedOverride(name: string, override: unknown): readonly string[] {
  const key = `package.json stackra.tasks.${name}`;
  if (
    !Array.isArray(override) ||
    override.length === 0 ||
    !override.every((word) => typeof word === "string" && word !== "")
  )
    throw new CliUsageError(
      `${key} must be a list of words, the program first (["oxfmt", "--write", "."])`,
    );
  const words = override as string[];
  const program = words[0] ?? "";
  if (!BIN_NAME.test(program))
    throw new CliUsageError(
      `${key} names "${program}", which is not a tool name: a task runs a tool from the app's node_modules/.bin by its name, never a path`,
    );
  // The CLI itself would make an allowed task name start a command an agent's rules deny under its own name.
  if (program.toLowerCase() === "stackra")
    throw new CliUsageError(
      `${key} names stackra itself: run that command by its own name, so the rules that allow, ask for or deny it still see it`,
    );
  if (REFUSED_TASK_PROGRAMS.has(program.toLowerCase()))
    throw new CliUsageError(
      `${key} names ${program}, which runs whatever it is given: name the tool that does the work instead`,
    );
  return words;
}

/**
 * The run of task `name` in the app at `root`.
 *
 * @param name - the task (`format`, `test:int`).
 * @param root - the workspace root.
 * @returns undefined when `TASKS` has no task of that name.
 * @throws CliUsageError when the app's override is not a list of words or names a program a task may not run.
 * @example
 * resolveTask("format:check", "/app"); // { command: "oxfmt", args: ["--check", "."], source: "default" }
 */
export function resolveTask(name: string, root: string): ResolvedTask | undefined {
  const builtIn = TASKS.find((task) => task.name === name);
  if (builtIn === undefined) return undefined;
  // Only a wrapper's own command reads the override; the member tasks keep the fan-out the member scripts answer.
  const override = builtIn.answeredBy === "wrapper" ? appTasks(root)?.[name] : undefined;
  if (override !== undefined) {
    const [command = "", ...args] = checkedOverride(name, override);
    return { command, args, source: "app" };
  }
  return builtIn.from === undefined
    ? { command: builtIn.command, args: builtIn.args, source: "default" }
    : { command: builtIn.command, args: builtIn.args, source: "default", from: builtIn.from };
}
