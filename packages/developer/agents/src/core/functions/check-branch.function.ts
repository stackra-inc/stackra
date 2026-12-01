/**
 * Stackra file contract:
 * Purpose: `checkBranch(branch, keys)`, ADR 0065 decision 5: a branch has the tracker's shape
 *          (`figentra/sta-<n>-<slug>`); `main`, a detached HEAD and a bot's branch are exempt.
 * Boundary: pure; the pre-push hook prints it as a warning, check-pr enforces it.
 * Runtime: isomorphic
 * Governing contract: ADR 0065 (decision 5); STA-2941 (ported from Figentra Flow 0.11.0).
 */
import { isBotBranch } from "#core/functions/is-bot-branch.function";
import type { KeyScheme } from "#core/types/key-scheme.type";

/**
 * The branch-name problems, as warnings for the hook.
 *
 * @param branch - the branch name.
 * @param keys - the key scheme.
 * @returns one problem when the branch has another shape.
 * @example
 * checkBranch("my-branch", keys); // ["branch `my-branch` is not `figentra|delegate/sta-<n>-<slug>` …"]
 */
export function checkBranch(branch: string, keys: KeyScheme): string[] {
  if (!branch || branch === "HEAD" || branch === "main" || isBotBranch(branch)) return [];
  return keys.isBranch(branch)
    ? []
    : [`branch \`${branch}\` is not \`${keys.branchShape}\` (the tracker's branch name)`];
}
