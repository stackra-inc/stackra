/**
 * Stackra file contract:
 * Purpose: `gitIdentityMissing(output)`: whether a failed `git commit` failed because git has no user identity on this
 *          machine (no `user.name` or `user.email`, and none it could guess); `GIT_IDENTITY_COMMANDS` (its own
 *          constant file) holds the two `git config` commands that give it one. `stackra create` reads its first commit's failure with it, so a
 *          fresh machine (a new build box, a container, a CI runner) is told to set its identity instead of being told
 *          the app's git hooks refused the commit when no hook failed (STA-3462).
 * Boundary: pure; reads one string, writes nothing and runs nothing.
 * Runtime: node
 * Governing contract: STA-1952 spec FR-012 (the first commit); STA-2877 plan item A27; STA-3462.
 */

/**
 * What git prints when it has no identity to write on a commit, in each of its forms:
 * - `*** Please tell me who you are.`: the banner above the hint (every git since 1.7);
 * - `unable to auto-detect email address`: no `user.email`, and the host gave no usable name (exit 128);
 * - `empty ident name ... not allowed`: no `user.name`, and the account has no full name;
 * - `no email was given and auto-detection is disabled` / `no name was given ...`: `user.useConfigOnly` is set.
 * A hook's own output never says these, so a match means the commit was refused for the identity alone.
 */
const IDENTITY_PATTERNS: readonly RegExp[] = [
  /please tell me who you are/i,
  /unable to auto-detect email address/i,
  /empty ident name .*not allowed/i,
  /no (?:email|name) was given and auto-detection is disabled/i,
];

/**
 * Whether git's output says it has no user identity to commit with.
 *
 * @param output - what the failed `git commit` printed (a `CommandError`'s detail), its message, or both joined.
 * @returns true when the output carries one of git's "no identity" errors; false for anything else, a hook's
 *          refusal included.
 * @example
 * gitIdentityMissing("fatal: unable to auto-detect email address (got 'root@box.(none)')"); // true
 * gitIdentityMissing("cspell: 1 issue in README.md"); // false: a hook refused it
 */
export function gitIdentityMissing(output: string): boolean {
  return IDENTITY_PATTERNS.some((pattern) => pattern.test(output));
}
