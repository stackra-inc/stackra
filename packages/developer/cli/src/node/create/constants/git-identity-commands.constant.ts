/**
 * Stackra file contract:
 * Purpose: `GIT_IDENTITY_COMMANDS`, the two `git config` commands that give git a user identity. `stackra create`
 *          prints them in its warning and its next steps when the first commit failed because git has none (a fresh
 *          machine: a new build box, a container, a CI runner; `gitIdentityMissing` decides), STA-3462.
 * Boundary: data only.
 * Runtime: node
 * Governing contract: STA-1952 spec FR-012 (the first commit); STA-2877 plan item A27; STA-3462.
 */

/**
 * The two commands, name then email, as the next steps print them: global, so every repository on the machine (the
 * new app's first) can commit. The values are placeholders the developer replaces with their own.
 */
export const GIT_IDENTITY_COMMANDS: readonly string[] = [
  'git config --global user.name "Your Name"',
  'git config --global user.email "you@example.com"',
];
