/**
 * Stackra file contract:
 * Purpose: `TaskDefinition`, one task of a created app as `stackra <task>` runs it at the workspace root: its name (the
 *          command name, and the root `package.json` script it stands for), its help line, the program and arguments
 *          that do the work by default, and who answers the command.
 * Boundary: type only; the built-in tasks are `TASKS`, and an app replaces a task's program and arguments under
 *           `package.json` `stackra.tasks.<name>` (`resolveTask`).
 * Runtime: node
 * Governing contract: amendment 2026-12-04 item A45 (one front door: tasks, not tools; rule 2: the tool behind a task
 *                     is a built-in default an app can override); item A51 (script names).
 */

/** One task of a created app. */
export type TaskDefinition = {
  /** The command name after `stackra` and the root script it stands for (`format:check`). */
  readonly name: string;

  /** One line for `stackra --help`. */
  readonly summary: string;

  /**
   * The program that does the work by default (`oxfmt`), found in the workspace root's own `node_modules/.bin` and
   * nowhere else, unless `from` is `system`.
   */
  readonly command: string;

  /**
   * `system`: the program is a toolchain binary the app pins outside its packages (pnpm through `packageManager`,
   * gitleaks through `mise.toml`), so it is found on the system `PATH`. Only a built-in default can say so; an app's
   * override always runs a tool from its `node_modules/.bin`.
   */
  readonly from?: "system";

  /** Its arguments by default; the words after `--` on the command line are added after them. */
  readonly args: readonly string[];

  /** Other names the command answers to (`i` for `install`). */
  readonly aliases?: readonly string[];

  /**
   * `wrapper`: a front-door command of its own (`stackra format`). `member`: the member tool command of the same name
   * (`stackra build|typecheck|lint|test`) answers it, and runs this definition only at the workspace root, so a
   * member's own `stackra test` keeps running its tool directly.
   */
  readonly answeredBy: "wrapper" | "member";
};
