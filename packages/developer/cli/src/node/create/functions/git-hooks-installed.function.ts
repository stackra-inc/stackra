/**
 * Stackra file contract:
 * Purpose: `gitHooksInstalled(directory)`, whether the new app's repository has git hooks: a file in `.git/hooks` that
 *          is not one of git's own `*.sample` files. `stackra create` asks after the install, and runs the app's own
 *          hook install when the answer is no (plan item A27, lessons L82 and L128: an app without hooks commits with
 *          no secret scan, format, spelling or message check).
 * Boundary: reads one folder; writes nothing. A missing folder counts as no hooks.
 * Runtime: node
 * Governing contract: STA-1952 spec FR-012 (the first commit); STA-2877 plan item A27.
 */
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";

/**
 * Whether `directory/.git/hooks` holds a hook.
 *
 * @param directory - the app's root, where `git init` ran.
 * @example
 * gitHooksInstalled("/work/shop"); // true once lefthook wrote pre-commit, commit-msg and pre-push
 */
export function gitHooksInstalled(directory: string): boolean {
  const hooks = join(directory, ".git", "hooks");
  if (!existsSync(hooks)) return false;
  // `git init` copies its templates (`pre-commit.sample` and so on), which never run; only a real hook counts.
  return readdirSync(hooks).some((file) => !file.endsWith(".sample"));
}
