/**
 * Stackra file contract:
 * Purpose: `ResolvedTask`, what one task of an app runs (the program and its arguments) and where that came from: the
 *          built-in default in `TASKS` or the app's own `package.json` `stackra.tasks.<name>`.
 * Boundary: type only; `resolveTask` builds it.
 * Runtime: node
 * Governing contract: amendment 2026-12-04 item A45 rule 2 (the tool behind a task is a default an app can override).
 */

/** What a task runs, and where that came from. */
export type ResolvedTask = {
  /** The program the task starts (`pnpm`, `vitest`, an app's own tool). */
  readonly command: string;

  /** Its arguments, before the words given after `--`. */
  readonly args: readonly string[];

  /** `default`: the built-in `TASKS` entry; `app`: the app's `package.json` `stackra.tasks.<name>`. */
  readonly source: "default" | "app";

  /** `system`: a built-in default found on the system `PATH` (pnpm, gitleaks); else the app's `node_modules/.bin`. */
  readonly from?: "system";
};
