/**
 * Stackra file contract:
 * Purpose: `runTask(name, extra, cwd, io)`, runs one task of the app around `cwd` at its workspace root: resolves the
 *          program (`resolveTask`: the app's override or the built-in default), finds it in the workspace root's own
 *          `node_modules/.bin`, prints the exact command line first (`$ turbo run test --filter=api`), then starts it
 *          with the words given after `--` added at the end, and resolves with the program's own exit code.
 * Boundary: starts one program through `runProcess` (no shell). The program comes from `<root>/node_modules/.bin` and
 *           nowhere else: never a parent folder, a global install or the system `PATH`, except the two built-in
 *           toolchain binaries marked `from: "system"` (pnpm, gitleaks). A program that is not there is one clear line
 *           on standard error and exit 127, and nothing starts. An app's override that turns out to start the Stackra
 *           CLI (by real path, `isStackraBin`) is refused. `PATH` for the child holds the root's `.bin` only, so what
 *           the tool starts in turn is pinned the same way. Never adds a flag the user did not type.
 * Runtime: node
 * Governing contract: amendment 2026-12-04 item A45 rules 1 and 2 (wrappers print the real command; extra arguments
 *                     go after `--`); ADR 0295 decision 5 (the app's pinned tools); front-door review of 2026-12-04
 *                     (H1, M4).
 */
import { existsSync } from "node:fs";
import { join } from "node:path";

import { CliUsageError } from "#node/errors/cli-usage.error";
import { findCliPackageRoot } from "#node/front-door/functions/find-cli-package-root.function";
import { isStackraBin } from "#node/front-door/functions/is-stackra-bin.function";
import { resolveTask } from "#node/front-door/functions/resolve-task.function";
import { showCommand } from "#node/front-door/functions/show-command.function";
import { runProcess } from "#node/functions/run-process.function";
import { workspaceRoot } from "#node/functions/workspace-root.function";
import type { CliIo } from "#node/types/cli-io.type";

/**
 * Runs task `name` and resolves with its exit code.
 *
 * @param name - the task (`format`, `test:int`).
 * @param extra - the words given after `--`, passed on untouched.
 * @param cwd - where the command was typed; the task runs at the workspace root around it.
 * @param io - where the command line and, when piped, the program's output go.
 * @throws Error when no task of that name exists (a programming error: every caller names a `TASKS` entry).
 * @throws CliUsageError when the app's override is malformed or names a program a task may not run.
 * @example
 * await runTask("format:check", [], "/app/services/api", io); // prints "$ oxfmt --check ." and runs it in /app
 */
export async function runTask(
  name: string,
  extra: readonly string[],
  cwd: string,
  io: CliIo,
  env?: Readonly<Record<string, string>>,
): Promise<number> {
  const root = workspaceRoot(cwd);
  const task = resolveTask(name, root);
  if (task === undefined) throw new Error(`no task named ${name}`);
  let program = task.command;
  if (task.from !== "system") {
    program = join(root, "node_modules", ".bin", task.command);
    if (!existsSync(program)) {
      const named = task.source === "app" ? ` (package.json stackra.tasks.${name} names it)` : "";
      io.err(
        `stackra: ${task.command} is not installed in this app${named}: there is no ${program}; run stackra install, or add the package that provides it with pnpm add -D\n`,
      );
      return 127;
    }
    // A link or shim under another name can still be the CLI; the name check in `resolveTask` cannot see that.
    if (task.source === "app" && isStackraBin(program, findCliPackageRoot()))
      throw new CliUsageError(
        `package.json stackra.tasks.${name} names ${task.command}, which starts stackra itself: run that command by its own name`,
      );
  }
  const args = [...task.args, ...extra];
  io.out(`${showCommand(task.command, args)}\n`);
  // `env` adds a caller's variables (a root `dev --verbose` hands `STACKRA_VERBOSE=1` to the member runs, A48).
  return runProcess(
    { command: program, args, cwd: root, binsUpTo: root, ...(env === undefined ? {} : { env }) },
    io,
  );
}
